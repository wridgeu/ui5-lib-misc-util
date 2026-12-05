import CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import Rotation from "ui5/misc/util/spatial/cellgrid/Rotation";
import DropAction from "ui5/misc/util/spatial/DropAction";
import DisplacementPlacement from "ui5/misc/util/spatial/cellgrid/DisplacementPlacement";
import CellGridDragResult from "ui5/misc/util/spatial/cellgrid/CellGridDragResult";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/spatial/CornerShape";
import { TextAlign } from "sap/ui/core/library";
import CSSGridTrack from "ui5/misc/util/spatial/CSSGridTrack";
import Accent from "ui5/misc/util/spatial/Accent";
import SwapMode from "ui5/misc/util/spatial/cellgrid/SwapMode";
import PlacementMode from "ui5/misc/util/spatial/cellgrid/PlacementMode";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./CellGrid" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $CellGridSettings extends $ControlSettings {

        /**
         * Domain key of the root frame, which is this grid's own
        identity in the consumer's model. Reported as
        `targetParentKey` / `sourceParentKey` for root-frame drops,
        so a commit can name its destination without the key being
        plumbed out of band. An item whose `parentKey` names
        this value resolves to the root frame.
         */
        key?: string | PropertyBindingInfo;

        /**
         * Width of the CellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the CellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag or resize gesture and discards
        pending FLIP captures.
         */
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the CellGrid shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilCellGrid-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag or resize gesture and discards
        pending FLIP captures.
         */
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional secondary label rendered below the title. Ignored when
        the `header` aggregation is non-empty.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Primary label rendered in the header above the shell. Typically
        the handling-unit identifier in EWM scenarios. Ignored when the
        `header` aggregation is non-empty.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the CellGrid's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the grid element with higher-specificity
        CSS (`.myClass .ui5MiscUtilCellGrid__grid { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` or `fit-content` is already present.
        
        Interacts with `width` smart-sizing (fixed units auto-size the container
        via `fit-content`; flexible units like `"1fr"` stretch to the parent and
        collapse to `0` inside an auto-sized parent unless `width` or an ancestor
        width is constrained). At `rotation` `90` / `270`, fixed `cellWidth` and
        `cellHeight` tracks swap to preserve slot aspect ratio.
         */
        cellWidth?: CSSGridTrack | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping, `height` smart-sizing,
        auto-sized parent `"1fr"` collapse caveat, and `rotation` `90` / `270`
        fixed-track swap semantics as `cellWidth`.
         */
        cellHeight?: CSSGridTrack | PropertyBindingInfo | `{${string}}`;

        /**
         * Gap between grid cells (CSS size). Changing this cancels any active
        keyboard drag or resize gesture and discards pending FLIP captures.
         */
        gap?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Accent variant for the container surface.
         */
        accent?: Accent | PropertyBindingInfo | `{${string}}`;

        /**
         * Rotation in degrees (`Rotation.None=0`, `Rotation.Quarter=90`,
        `Rotation.Half=180`, `Rotation.ThreeQuarter=270`). At 90/270 degrees,
        fixed `cellWidth`/`cellHeight` tracks swap to preserve slot aspect ratio
        (flexible tracks stay on their CSS Grid axes); nested container
        `innerColumns`/`innerRows` frames do not rotate.
         */
        rotation?: Rotation | PropertyBindingInfo | `{${string}}`;

        /**
         * Master switch for drag-and-drop. When `true`, enables pointer and keyboard
        drag-and-drop (pressing `Space` on a focused movable cell switches from
        firing `press` to keyboard drag pickup) and activates `tapMoveEnabled`,
        `swapMode`, `showSwapDestination`, `dropFilter`, `autoUpdate`, and per-item
        `CellGridItem.movable` / `displaceable`. Flipping this to `false` mid-drag
        aborts a running mouse drag without firing `dragEnd`; keyboard drags are
        cancelled and do fire it.
         */
        dragDropEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * How many items may be displaced by a single swap-drop.
        - `None` (default): swapping is disabled; drops onto occupied cells
          are blocked.
        - `Single`: allows swap only when exactly one item is hit.
        - `Multi`: permits any collision count.
        
        Only effective when `dragDropEnabled` is `true`. Cross-frame
        exchanges (`"Nest"` / `"Unnest"`) always allow at most 1 occupant
        regardless of `swapMode` (when `swapMode !== "None"`). See
        `docs/controls/cellgrid.md` for the `Strict` vs `NearestFit`
        semantics.
         */
        swapMode?: SwapMode | PropertyBindingInfo | `{${string}}`;

        /**
         * How the grid resolves spatial conflicts during swap and rotation:
        - `Strict`: operations only succeed if the item fits at its exact target position.
        - `NearestFit` (default): if the target is blocked, searches for the nearest
          valid position by Manhattan distance. Swap moves the displaced item there;
          rotation repositions the rotating item itself (other items stay put),
          capped to a small radius to prevent surprising jumps. Candidate positions
          are also vetted by `dropFilter`, and committed position/rotation writes
          follow `autoUpdate`. An item with `movable=false` is never repositioned;
          its rotation is blocked instead.
        
        When `swapMode` is `"None"`, `placementMode` applies only to
        rotation. Cross-frame exchanges (`"Nest"` / `"Unnest"`) always use
        exact fit and do not fall back to nearest-fit search.
         */
        placementMode?: PlacementMode | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a preview indicator at the position where the
        displaced item will land during a swap. Requires `dragDropEnabled="true"`
        and `swapMode !== "None"`; applies to pointer and keyboard drags only
        (not two-tap `tapMoveEnabled`).
        
        The indicator text is resolved from the displaced `CellGridItem`'s
        properties using the fallback chain:
        `indicatorLabel` > `key` > `title` > empty string.
         */
        showSwapDestination?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Key of the currently highlighted/selected item (matches
        `CellGridItem.key`). Controlled-only: clicking or pressing a cell
        fires `press` and does not update `selectedKey` automatically.
        Updates the DOM in place without re-rendering the grid.
         */
        selectedKey?: string | PropertyBindingInfo;

        /**
         * Enables touch-friendly two-tap move mode when `dragDropEnabled` is
        also `true`. First tap on a movable item picks it up (fires
        `dragStart` and suppresses `press` on that movable item); second
        tap on a destination cell places/swaps/nests it (fires
        `dropRequested`, `drop`, `dragEnd`); tapping the picked item again
        or pressing Escape cancels. Tapping a container cell as the
        destination targets `(1, 1)` inside that container's inner grid.
         */
        tapMoveEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions.
        Applies to the root frame only (nested container inner grids do not
        render a debug overlay).
         */
        showDebugGrid?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` (and `parentKey` / `rotation` when changed), keyboard rotation
        commits update `rotation` (and `column` / `row` when `NearestFit`
        shifts the item), and resize commits update `columnSpan` / `rowSpan`
        on the item. When `false`, the control fires `drop` / `rotate`
        / `resize` and leaves the write to the consumer (e.g. for
        server-confirmed flows).
        
        Two-way bindings receive the position write synchronously on drop.
        Server-confirmed flows should set this to `false` and commit from the
        `drop` / `rotate` / `resize` event (or use
        `dropRequested.preventDefault()` to veto). See
        [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards).
         */
        autoUpdate?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Effective during drag-and-drop (`dragDropEnabled="true"`) and
        during `NearestFit` keyboard rotation shifts
        (`rotateEnabled="true"`); does not apply to resize gestures. Skipped
        on targets that are already structurally `"Blocked"` (out of bounds,
        collision without an allowable swap, non-displaceable occupant, or
        nesting cycle). Can be bound declaratively in XML views
        (`dropFilter=".onDropFilter"`).
        
        Signature (`CellGridDropFilter`):
        `(draggedItem, column, row, occupyingItems, displacedPlacements, targetParent) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "Blocked". For mouse drops the dropRequested
        event still fires with `action: "Blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap or
        cross-frame exchange is on the table. `displacedPlacements` mirrors
        the `dropRequested` event payload: planned destinations for each
        displaced item when the resolved action is a `"Swap"` or a
        cross-frame `"Nest"` / `"Unnest"` exchange, empty otherwise.
        
        `column` and `row` are relative to the *destination frame*,
        which with nesting enabled is not always the root grid: a
        drop into a container's inner grid reports that container's
        inner coordinates. `targetParent` identifies that destination
        frame: `null` for the root grid, or the container
        `CellGridItem` for an inner grid.
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * Master switch for user-driven resize. When `false`, the corner grip is
        not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
        and the per-item `resizable` flag has no effect. Symmetric with
        `dragDropEnabled`. Resize never swaps or displaces neighboring items
        and does not invoke `dropFilter`; colliding footprints are blocked.
        Committed span writes follow `autoUpdate`.
        
        Effective resize requires this flag and the per-item `resizable` flag.
         */
        resizeEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Master switch for user-driven keyboard rotation (`R` key on a focused
        cell or during a keyboard drag). When `false` (default), pressing `R`
        does nothing, `aria-keyshortcuts="r"` is omitted, and per-item
        `rotatable` has no effect. Symmetric with `dragDropEnabled` and
        `resizeEnabled`.
        
        Effective rotation requires this flag and the per-item `rotatable` flag.
         */
        rotateEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CellGrid in a `sap.m.Panel` and using its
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

        /**
         * Items displayed in the grid (default aggregation).
         */
        items?: CellGridItem[] | CellGridItem | AggregationBindingInfo | `{${string}}`;

        /**
         * External controls whose text labels the grid's `role=region` shell landmark.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (Enter, and Space when `dragDropEnabled` is `false`).
        When the click lands on an item (including spanning, rotated, or
        nested items), `column` and `row` report that item's logical anchor
        (`item.getColumn()` / `item.getRow()`) in its own frame, matching
        `sap.m.List#itemPress` semantics. Clicking a nested container's
        empty inner space reports the container item itself; clicking a
        nested child reports the child item. For root-frame empty-cell hits,
        `item` is omitted (the parameter is `undefined`) and `column` / `row`
        are the pixel-mapped logical coordinates of the clicked cell.
        Suppressed on movable items while `tapMoveEnabled` is active (taps
        start or complete a two-tap move instead).
         */
        press?: (event: CellGrid$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start, keyboard
        pickup via Space, or tap-move first tap when `tapMoveEnabled` is
        `true`). Call `preventDefault()` synchronously inside the handler to
        block the drag from starting at all. Useful for per-item or
        per-condition gating (e.g. read-only items, locked model state) where
        letting the user begin a drag and then rejecting at drop time would
        feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        dragStart?: (event: CellGrid$DragStartEvent) => void;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        dragEnd?: (event: CellGrid$DragEndEvent) => void;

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
        dropRequested?: (event: CellGrid$DropRequestedEvent) => void;

        /**
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, nest, and unnest actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
        `"Nest"`, `"Unnest"`, or `"Blocked"`.
         */
        drop?: (event: CellGrid$DropEvent) => void;

        /**
         * Fired when a keyboard item rotation is requested (pressing `R` on a
        focused item when `rotateEnabled` is `true` and `item.getRotatable()`
        is `true`; rotation is keyboard-only and not available during an
        HTML5 mouse drag). Call `preventDefault()` synchronously inside the
        handler to deny the rotation. Any `NearestFit` shift candidate is
        vetted by `dropFilter` before this event fires.
        
        When not prevented and `autoUpdate` is `true`, the control
        applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
        shifted the item) directly, then fires `rotate`. When `autoUpdate`
        is `false`, the consumer applies the update from `rotate` (or from
        this handler).
         */
        rotateRequested?: (event: CellGrid$RotateRequestedEvent) => void;

        /**
         * Fired after a keyboard item rotation has been processed (either
        auto-applied by the control when `autoUpdate` is `true`, or left
        to the consumer when `autoUpdate` is `false`). Does not fire when
        `rotateRequested` was prevented or the rotation was blocked.
         */
        rotate?: (event: CellGrid$RotateEvent) => void;

        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable`.
         */
        resizeRequested?: (event: CellGrid$ResizeRequestedEvent) => void;

        /**
         * Fired after a resize has been processed (either auto-applied by the
        control, or left to the consumer when `autoUpdate` is
        `false`). Does not fire when `resizeRequested` was prevented or the
        gesture was blocked.
         */
        resize?: (event: CellGrid$ResizeEvent) => void;
    }

    export default interface CellGrid {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Domain key of the root frame, which is this grid's own
        identity in the consumer's model. Reported as
        `targetParentKey` / `sourceParentKey` for root-frame drops,
        so a commit can name its destination without the key being
        plumbed out of band. An item whose `parentKey` names
        this value resolves to the root frame.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Domain key of the root frame, which is this grid's own
        identity in the consumer's model. Reported as
        `targetParentKey` / `sourceParentKey` for root-frame drops,
        so a commit can name its destination without the key being
        plumbed out of band. An item whose `parentKey` names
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
         * Width of the CellGrid container itself. Empty by default: the container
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
         * Width of the CellGrid container itself. Empty by default: the container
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
         * Height of the CellGrid container itself. Empty by default: the container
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
         * Height of the CellGrid container itself. Empty by default: the container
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
         * Number of columns in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag or resize gesture and discards
        pending FLIP captures.
         *
         * Default value is: 1
         * @returns Value of property "columns"
         */
        getColumns(): number;

        /**
         * Sets a new value for property "columns".
         *
         * Number of columns in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag or resize gesture and discards
        pending FLIP captures.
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
         * Corner shape of the CellGrid shell and each cell.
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
         * Corner shape of the CellGrid shell and each cell.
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
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilCellGrid-headerAlign` CSS custom property.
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
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilCellGrid-headerAlign` CSS custom property.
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
         * Number of rows in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag or resize gesture and discards
        pending FLIP captures.
         *
         * Default value is: 1
         * @returns Value of property "rows"
         */
        getRows(): number;

        /**
         * Sets a new value for property "rows".
         *
         * Number of rows in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag or resize gesture and discards
        pending FLIP captures.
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
         * Optional secondary label rendered below the title. Ignored when
        the `header` aggregation is non-empty.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional secondary label rendered below the title. Ignored when
        the `header` aggregation is non-empty.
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
         * Primary label rendered in the header above the shell. Typically
        the handling-unit identifier in EWM scenarios. Ignored when the
        `header` aggregation is non-empty.
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Primary label rendered in the header above the shell. Typically
        the handling-unit identifier in EWM scenarios. Ignored when the
        `header` aggregation is non-empty.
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
        overflowing. This keeps the visual inside the CellGrid's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the grid element with higher-specificity
        CSS (`.myClass .ui5MiscUtilCellGrid__grid { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` or `fit-content` is already present.
        
        Interacts with `width` smart-sizing (fixed units auto-size the container
        via `fit-content`; flexible units like `"1fr"` stretch to the parent and
        collapse to `0` inside an auto-sized parent unless `width` or an ancestor
        width is constrained). At `rotation` `90` / `270`, fixed `cellWidth` and
        `cellHeight` tracks swap to preserve slot aspect ratio.
         *
         * Default value is: "1fr"
         * @returns Value of property "cellWidth"
         */
        getCellWidth(): CSSGridTrack;

        /**
         * Sets a new value for property "cellWidth".
         *
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the CellGrid's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the grid element with higher-specificity
        CSS (`.myClass .ui5MiscUtilCellGrid__grid { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` or `fit-content` is already present.
        
        Interacts with `width` smart-sizing (fixed units auto-size the container
        via `fit-content`; flexible units like `"1fr"` stretch to the parent and
        collapse to `0` inside an auto-sized parent unless `width` or an ancestor
        width is constrained). At `rotation` `90` / `270`, fixed `cellWidth` and
        `cellHeight` tracks swap to preserve slot aspect ratio.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "1fr"
         * @param [cellWidth="1fr"] New value for property "cellWidth"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCellWidth(cellWidth: CSSGridTrack): this;

        // property: cellHeight

        /**
         * Gets current value of property "cellHeight".
         *
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping, `height` smart-sizing,
        auto-sized parent `"1fr"` collapse caveat, and `rotation` `90` / `270`
        fixed-track swap semantics as `cellWidth`.
         *
         * Default value is: "5rem"
         * @returns Value of property "cellHeight"
         */
        getCellHeight(): CSSGridTrack;

        /**
         * Sets a new value for property "cellHeight".
         *
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping, `height` smart-sizing,
        auto-sized parent `"1fr"` collapse caveat, and `rotation` `90` / `270`
        fixed-track swap semantics as `cellWidth`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "5rem"
         * @param [cellHeight="5rem"] New value for property "cellHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCellHeight(cellHeight: CSSGridTrack): this;

        // property: gap

        /**
         * Gets current value of property "gap".
         *
         * Gap between grid cells (CSS size). Changing this cancels any active
        keyboard drag or resize gesture and discards pending FLIP captures.
         *
         * Default value is: "0.25rem"
         * @returns Value of property "gap"
         */
        getGap(): CSSSize;

        /**
         * Sets a new value for property "gap".
         *
         * Gap between grid cells (CSS size). Changing this cancels any active
        keyboard drag or resize gesture and discards pending FLIP captures.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "0.25rem"
         * @param [gap="0.25rem"] New value for property "gap"
         * @returns Reference to "this" in order to allow method chaining
         */
        setGap(gap: CSSSize): this;

        // property: accent

        /**
         * Gets current value of property "accent".
         *
         * Accent variant for the container surface.
         *
         * Default value is: "Grey"
         * @returns Value of property "accent"
         */
        getAccent(): Accent;

        /**
         * Sets a new value for property "accent".
         *
         * Accent variant for the container surface.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Grey"
         * @param [accent="Grey"] New value for property "accent"
         * @returns Reference to "this" in order to allow method chaining
         */
        setAccent(accent: Accent): this;

        // property: rotation

        /**
         * Gets current value of property "rotation".
         *
         * Rotation in degrees (`Rotation.None=0`, `Rotation.Quarter=90`,
        `Rotation.Half=180`, `Rotation.ThreeQuarter=270`). At 90/270 degrees,
        fixed `cellWidth`/`cellHeight` tracks swap to preserve slot aspect ratio
        (flexible tracks stay on their CSS Grid axes); nested container
        `innerColumns`/`innerRows` frames do not rotate.
         *
         * Default value is: 0
         * @returns Value of property "rotation"
         */
        getRotation(): Rotation;

        /**
         * Sets a new value for property "rotation".
         *
         * Rotation in degrees (`Rotation.None=0`, `Rotation.Quarter=90`,
        `Rotation.Half=180`, `Rotation.ThreeQuarter=270`). At 90/270 degrees,
        fixed `cellWidth`/`cellHeight` tracks swap to preserve slot aspect ratio
        (flexible tracks stay on their CSS Grid axes); nested container
        `innerColumns`/`innerRows` frames do not rotate.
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
         * Master switch for drag-and-drop. When `true`, enables pointer and keyboard
        drag-and-drop (pressing `Space` on a focused movable cell switches from
        firing `press` to keyboard drag pickup) and activates `tapMoveEnabled`,
        `swapMode`, `showSwapDestination`, `dropFilter`, `autoUpdate`, and per-item
        `CellGridItem.movable` / `displaceable`. Flipping this to `false` mid-drag
        aborts a running mouse drag without firing `dragEnd`; keyboard drags are
        cancelled and do fire it.
         *
         * Default value is: false
         * @returns Value of property "dragDropEnabled"
         */
        getDragDropEnabled(): boolean;

        /**
         * Sets a new value for property "dragDropEnabled".
         *
         * Master switch for drag-and-drop. When `true`, enables pointer and keyboard
        drag-and-drop (pressing `Space` on a focused movable cell switches from
        firing `press` to keyboard drag pickup) and activates `tapMoveEnabled`,
        `swapMode`, `showSwapDestination`, `dropFilter`, `autoUpdate`, and per-item
        `CellGridItem.movable` / `displaceable`. Flipping this to `false` mid-drag
        aborts a running mouse drag without firing `dragEnd`; keyboard drags are
        cancelled and do fire it.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [dragDropEnabled=false] New value for property "dragDropEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDragDropEnabled(dragDropEnabled: boolean): this;

        // property: swapMode

        /**
         * Gets current value of property "swapMode".
         *
         * How many items may be displaced by a single swap-drop.
        - `None` (default): swapping is disabled; drops onto occupied cells
          are blocked.
        - `Single`: allows swap only when exactly one item is hit.
        - `Multi`: permits any collision count.
        
        Only effective when `dragDropEnabled` is `true`. Cross-frame
        exchanges (`"Nest"` / `"Unnest"`) always allow at most 1 occupant
        regardless of `swapMode` (when `swapMode !== "None"`). See
        `docs/controls/cellgrid.md` for the `Strict` vs `NearestFit`
        semantics.
         *
         * Default value is: "None"
         * @returns Value of property "swapMode"
         */
        getSwapMode(): SwapMode;

        /**
         * Sets a new value for property "swapMode".
         *
         * How many items may be displaced by a single swap-drop.
        - `None` (default): swapping is disabled; drops onto occupied cells
          are blocked.
        - `Single`: allows swap only when exactly one item is hit.
        - `Multi`: permits any collision count.
        
        Only effective when `dragDropEnabled` is `true`. Cross-frame
        exchanges (`"Nest"` / `"Unnest"`) always allow at most 1 occupant
        regardless of `swapMode` (when `swapMode !== "None"`). See
        `docs/controls/cellgrid.md` for the `Strict` vs `NearestFit`
        semantics.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "None"
         * @param [swapMode="None"] New value for property "swapMode"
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
          capped to a small radius to prevent surprising jumps. Candidate positions
          are also vetted by `dropFilter`, and committed position/rotation writes
          follow `autoUpdate`. An item with `movable=false` is never repositioned;
          its rotation is blocked instead.
        
        When `swapMode` is `"None"`, `placementMode` applies only to
        rotation. Cross-frame exchanges (`"Nest"` / `"Unnest"`) always use
        exact fit and do not fall back to nearest-fit search.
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
          capped to a small radius to prevent surprising jumps. Candidate positions
          are also vetted by `dropFilter`, and committed position/rotation writes
          follow `autoUpdate`. An item with `movable=false` is never repositioned;
          its rotation is blocked instead.
        
        When `swapMode` is `"None"`, `placementMode` applies only to
        rotation. Cross-frame exchanges (`"Nest"` / `"Unnest"`) always use
        exact fit and do not fall back to nearest-fit search.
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
         * Whether to show a preview indicator at the position where the
        displaced item will land during a swap. Requires `dragDropEnabled="true"`
        and `swapMode !== "None"`; applies to pointer and keyboard drags only
        (not two-tap `tapMoveEnabled`).
        
        The indicator text is resolved from the displaced `CellGridItem`'s
        properties using the fallback chain:
        `indicatorLabel` > `key` > `title` > empty string.
         *
         * Default value is: false
         * @returns Value of property "showSwapDestination"
         */
        getShowSwapDestination(): boolean;

        /**
         * Sets a new value for property "showSwapDestination".
         *
         * Whether to show a preview indicator at the position where the
        displaced item will land during a swap. Requires `dragDropEnabled="true"`
        and `swapMode !== "None"`; applies to pointer and keyboard drags only
        (not two-tap `tapMoveEnabled`).
        
        The indicator text is resolved from the displaced `CellGridItem`'s
        properties using the fallback chain:
        `indicatorLabel` > `key` > `title` > empty string.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [showSwapDestination=false] New value for property "showSwapDestination"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowSwapDestination(showSwapDestination: boolean): this;

        // property: selectedKey

        /**
         * Gets current value of property "selectedKey".
         *
         * Key of the currently highlighted/selected item (matches
        `CellGridItem.key`). Controlled-only: clicking or pressing a cell
        fires `press` and does not update `selectedKey` automatically.
        Updates the DOM in place without re-rendering the grid.
         *
         * Default value is: ""
         * @returns Value of property "selectedKey"
         */
        getSelectedKey(): string;

        /**
         * Sets a new value for property "selectedKey".
         *
         * Key of the currently highlighted/selected item (matches
        `CellGridItem.key`). Controlled-only: clicking or pressing a cell
        fires `press` and does not update `selectedKey` automatically.
        Updates the DOM in place without re-rendering the grid.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [selectedKey=""] New value for property "selectedKey"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectedKey(selectedKey: string): this;

        // property: tapMoveEnabled

        /**
         * Gets current value of property "tapMoveEnabled".
         *
         * Enables touch-friendly two-tap move mode when `dragDropEnabled` is
        also `true`. First tap on a movable item picks it up (fires
        `dragStart` and suppresses `press` on that movable item); second
        tap on a destination cell places/swaps/nests it (fires
        `dropRequested`, `drop`, `dragEnd`); tapping the picked item again
        or pressing Escape cancels. Tapping a container cell as the
        destination targets `(1, 1)` inside that container's inner grid.
         *
         * Default value is: false
         * @returns Value of property "tapMoveEnabled"
         */
        getTapMoveEnabled(): boolean;

        /**
         * Sets a new value for property "tapMoveEnabled".
         *
         * Enables touch-friendly two-tap move mode when `dragDropEnabled` is
        also `true`. First tap on a movable item picks it up (fires
        `dragStart` and suppresses `press` on that movable item); second
        tap on a destination cell places/swaps/nests it (fires
        `dropRequested`, `drop`, `dragEnd`); tapping the picked item again
        or pressing Escape cancels. Tapping a container cell as the
        destination targets `(1, 1)` inside that container's inner grid.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [tapMoveEnabled=false] New value for property "tapMoveEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTapMoveEnabled(tapMoveEnabled: boolean): this;

        // property: showDebugGrid

        /**
         * Gets current value of property "showDebugGrid".
         *
         * Whether to show a debug grid overlay visualizing all cell positions.
        Applies to the root frame only (nested container inner grids do not
        render a debug overlay).
         *
         * Default value is: false
         * @returns Value of property "showDebugGrid"
         */
        getShowDebugGrid(): boolean;

        /**
         * Sets a new value for property "showDebugGrid".
         *
         * Whether to show a debug grid overlay visualizing all cell positions.
        Applies to the root frame only (nested container inner grids do not
        render a debug overlay).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [showDebugGrid=false] New value for property "showDebugGrid"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowDebugGrid(showDebugGrid: boolean): this;

        // property: autoUpdate

        /**
         * Gets current value of property "autoUpdate".
         *
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` (and `parentKey` / `rotation` when changed), keyboard rotation
        commits update `rotation` (and `column` / `row` when `NearestFit`
        shifts the item), and resize commits update `columnSpan` / `rowSpan`
        on the item. When `false`, the control fires `drop` / `rotate`
        / `resize` and leaves the write to the consumer (e.g. for
        server-confirmed flows).
        
        Two-way bindings receive the position write synchronously on drop.
        Server-confirmed flows should set this to `false` and commit from the
        `drop` / `rotate` / `resize` event (or use
        `dropRequested.preventDefault()` to veto). See
        [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards).
         *
         * Default value is: true
         * @returns Value of property "autoUpdate"
         */
        getAutoUpdate(): boolean;

        /**
         * Sets a new value for property "autoUpdate".
         *
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` (and `parentKey` / `rotation` when changed), keyboard rotation
        commits update `rotation` (and `column` / `row` when `NearestFit`
        shifts the item), and resize commits update `columnSpan` / `rowSpan`
        on the item. When `false`, the control fires `drop` / `rotate`
        / `resize` and leaves the write to the consumer (e.g. for
        server-confirmed flows).
        
        Two-way bindings receive the position write synchronously on drop.
        Server-confirmed flows should set this to `false` and commit from the
        `drop` / `rotate` / `resize` event (or use
        `dropRequested.preventDefault()` to veto). See
        [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [autoUpdate=true] New value for property "autoUpdate"
         * @returns Reference to "this" in order to allow method chaining
         */
        setAutoUpdate(autoUpdate: boolean): this;

        // property: dropFilter

        /**
         * Gets current value of property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Effective during drag-and-drop (`dragDropEnabled="true"`) and
        during `NearestFit` keyboard rotation shifts
        (`rotateEnabled="true"`); does not apply to resize gestures. Skipped
        on targets that are already structurally `"Blocked"` (out of bounds,
        collision without an allowable swap, non-displaceable occupant, or
        nesting cycle). Can be bound declaratively in XML views
        (`dropFilter=".onDropFilter"`).
        
        Signature (`CellGridDropFilter`):
        `(draggedItem, column, row, occupyingItems, displacedPlacements, targetParent) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "Blocked". For mouse drops the dropRequested
        event still fires with `action: "Blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap or
        cross-frame exchange is on the table. `displacedPlacements` mirrors
        the `dropRequested` event payload: planned destinations for each
        displaced item when the resolved action is a `"Swap"` or a
        cross-frame `"Nest"` / `"Unnest"` exchange, empty otherwise.
        
        `column` and `row` are relative to the *destination frame*,
        which with nesting enabled is not always the root grid: a
        drop into a container's inner grid reports that container's
        inner coordinates. `targetParent` identifies that destination
        frame: `null` for the root grid, or the container
        `CellGridItem` for an inner grid.
         *
         * @returns Value of property "dropFilter"
         */
        getDropFilter(): Function | null;

        /**
         * Sets a new value for property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Effective during drag-and-drop (`dragDropEnabled="true"`) and
        during `NearestFit` keyboard rotation shifts
        (`rotateEnabled="true"`); does not apply to resize gestures. Skipped
        on targets that are already structurally `"Blocked"` (out of bounds,
        collision without an allowable swap, non-displaceable occupant, or
        nesting cycle). Can be bound declaratively in XML views
        (`dropFilter=".onDropFilter"`).
        
        Signature (`CellGridDropFilter`):
        `(draggedItem, column, row, occupyingItems, displacedPlacements, targetParent) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "Blocked". For mouse drops the dropRequested
        event still fires with `action: "Blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap or
        cross-frame exchange is on the table. `displacedPlacements` mirrors
        the `dropRequested` event payload: planned destinations for each
        displaced item when the resolved action is a `"Swap"` or a
        cross-frame `"Nest"` / `"Unnest"` exchange, empty otherwise.
        
        `column` and `row` are relative to the *destination frame*,
        which with nesting enabled is not always the root grid: a
        drop into a container's inner grid reports that container's
        inner coordinates. `targetParent` identifies that destination
        frame: `null` for the root grid, or the container
        `CellGridItem` for an inner grid.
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
         * Master switch for user-driven resize. When `false`, the corner grip is
        not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
        and the per-item `resizable` flag has no effect. Symmetric with
        `dragDropEnabled`. Resize never swaps or displaces neighboring items
        and does not invoke `dropFilter`; colliding footprints are blocked.
        Committed span writes follow `autoUpdate`.
        
        Effective resize requires this flag and the per-item `resizable` flag.
         *
         * Default value is: false
         * @returns Value of property "resizeEnabled"
         */
        getResizeEnabled(): boolean;

        /**
         * Sets a new value for property "resizeEnabled".
         *
         * Master switch for user-driven resize. When `false`, the corner grip is
        not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
        and the per-item `resizable` flag has no effect. Symmetric with
        `dragDropEnabled`. Resize never swaps or displaces neighboring items
        and does not invoke `dropFilter`; colliding footprints are blocked.
        Committed span writes follow `autoUpdate`.
        
        Effective resize requires this flag and the per-item `resizable` flag.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [resizeEnabled=false] New value for property "resizeEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setResizeEnabled(resizeEnabled: boolean): this;

        // property: rotateEnabled

        /**
         * Gets current value of property "rotateEnabled".
         *
         * Master switch for user-driven keyboard rotation (`R` key on a focused
        cell or during a keyboard drag). When `false` (default), pressing `R`
        does nothing, `aria-keyshortcuts="r"` is omitted, and per-item
        `rotatable` has no effect. Symmetric with `dragDropEnabled` and
        `resizeEnabled`.
        
        Effective rotation requires this flag and the per-item `rotatable` flag.
         *
         * Default value is: false
         * @returns Value of property "rotateEnabled"
         */
        getRotateEnabled(): boolean;

        /**
         * Sets a new value for property "rotateEnabled".
         *
         * Master switch for user-driven keyboard rotation (`R` key on a focused
        cell or during a keyboard drag). When `false` (default), pressing `R`
        does nothing, `aria-keyshortcuts="r"` is omitted, and per-item
        `rotatable` has no effect. Symmetric with `dragDropEnabled` and
        `resizeEnabled`.
        
        Effective rotation requires this flag and the per-item `rotatable` flag.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [rotateEnabled=false] New value for property "rotateEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRotateEnabled(rotateEnabled: boolean): this;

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
        the CellGrid in a `sap.m.Panel` and using its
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
        the CellGrid in a `sap.m.Panel` and using its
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
        the CellGrid in a `sap.m.Panel` and using its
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
        the CellGrid in a `sap.m.Panel` and using its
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
        the CellGrid in a `sap.m.Panel` and using its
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
        the CellGrid in a `sap.m.Panel` and using its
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
        the CellGrid in a `sap.m.Panel` and using its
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
         *
         * Items displayed in the grid (default aggregation).
         */
        getItems(): CellGridItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: CellGridItem): this;

        /**
         * Inserts a item into the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to insert; if empty, nothing is inserted
         * @param index The "0"-based index the item should be inserted at; for
         *              a negative value of "iIndex", the item is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the item is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertItem(items: CellGridItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | CellGridItem): CellGridItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Items displayed in the grid (default aggregation).
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): CellGridItem[];

        /**
         * Checks for the provided "ui5.misc.util.spatial.cellgrid.CellGridItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: CellGridItem): number;

        /**
         * Destroys all the items in the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyItems(): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: press

        /**
         * Attaches event handler "fn" to the "press" event of this "CellGrid".
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (Enter, and Space when `dragDropEnabled` is `false`).
        When the click lands on an item (including spanning, rotated, or
        nested items), `column` and `row` report that item's logical anchor
        (`item.getColumn()` / `item.getRow()`) in its own frame, matching
        `sap.m.List#itemPress` semantics. Clicking a nested container's
        empty inner space reports the container item itself; clicking a
        nested child reports the child item. For root-frame empty-cell hits,
        `item` is omitted (the parameter is `undefined`) and `column` / `row`
        are the pixel-mapped logical coordinates of the clicked cell.
        Suppressed on movable items while `tapMoveEnabled` is active (taps
        start or complete a two-tap move instead).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress(fn: (event: CellGrid$PressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "press" event of this "CellGrid".
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (Enter, and Space when `dragDropEnabled` is `false`).
        When the click lands on an item (including spanning, rotated, or
        nested items), `column` and `row` report that item's logical anchor
        (`item.getColumn()` / `item.getRow()`) in its own frame, matching
        `sap.m.List#itemPress` semantics. Clicking a nested container's
        empty inner space reports the container item itself; clicking a
        nested child reports the child item. For root-frame empty-cell hits,
        `item` is omitted (the parameter is `undefined`) and `column` / `row`
        are the pixel-mapped logical coordinates of the clicked cell.
        Suppressed on movable items while `tapMoveEnabled` is active (taps
        start or complete a two-tap move instead).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "press" event of this "CellGrid".
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (Enter, and Space when `dragDropEnabled` is `false`).
        When the click lands on an item (including spanning, rotated, or
        nested items), `column` and `row` report that item's logical anchor
        (`item.getColumn()` / `item.getRow()`) in its own frame, matching
        `sap.m.List#itemPress` semantics. Clicking a nested container's
        empty inner space reports the container item itself; clicking a
        nested child reports the child item. For root-frame empty-cell hits,
        `item` is omitted (the parameter is `undefined`) and `column` / `row`
        are the pixel-mapped logical coordinates of the clicked cell.
        Suppressed on movable items while `tapMoveEnabled` is active (taps
        start or complete a two-tap move instead).
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPress(fn: (event: CellGrid$PressEvent) => void, listener?: object): this;

        /**
         * Fires event "press" to attached listeners.
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (Enter, and Space when `dragDropEnabled` is `false`).
        When the click lands on an item (including spanning, rotated, or
        nested items), `column` and `row` report that item's logical anchor
        (`item.getColumn()` / `item.getRow()`) in its own frame, matching
        `sap.m.List#itemPress` semantics. Clicking a nested container's
        empty inner space reports the container item itself; clicking a
        nested child reports the child item. For root-frame empty-cell hits,
        `item` is omitted (the parameter is `undefined`) and `column` / `row`
        are the pixel-mapped logical coordinates of the clicked cell.
        Suppressed on movable items while `tapMoveEnabled` is active (taps
        start or complete a two-tap move instead).
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.column] 1-based logical column. Equals `item.getColumn()` when an item was hit.
         * @param [mParameters.row] 1-based logical row. Equals `item.getRow()` when an item was hit.
         * @param [mParameters.item] The CellGridItem at this position, or `undefined` for empty-cell hits.
         * @param [mParameters.browserEvent] The native browser event
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        firePress(parameters?: CellGrid$PressEventParameters): this;

        // event: dragStart

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "CellGrid".
         *
         * Fired when a drag operation begins (mouse drag-start, keyboard
        pickup via Space, or tap-move first tap when `tapMoveEnabled` is
        `true`). Call `preventDefault()` synchronously inside the handler to
        block the drag from starting at all. Useful for per-item or
        per-condition gating (e.g. read-only items, locked model state) where
        letting the user begin a drag and then rejecting at drop time would
        feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart(fn: (event: CellGrid$DragStartEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "CellGrid".
         *
         * Fired when a drag operation begins (mouse drag-start, keyboard
        pickup via Space, or tap-move first tap when `tapMoveEnabled` is
        `true`). Call `preventDefault()` synchronously inside the handler to
        block the drag from starting at all. Useful for per-item or
        per-condition gating (e.g. read-only items, locked model state) where
        letting the user begin a drag and then rejecting at drop time would
        feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragStart" event of this "CellGrid".
         *
         * Fired when a drag operation begins (mouse drag-start, keyboard
        pickup via Space, or tap-move first tap when `tapMoveEnabled` is
        `true`). Call `preventDefault()` synchronously inside the handler to
        block the drag from starting at all. Useful for per-item or
        per-condition gating (e.g. read-only items, locked model state) where
        letting the user begin a drag and then rejecting at drop time would
        feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragStart(fn: (event: CellGrid$DragStartEvent) => void, listener?: object): this;

        /**
         * Fires event "dragStart" to attached listeners.
         *
         * Fired when a drag operation begins (mouse drag-start, keyboard
        pickup via Space, or tap-move first tap when `tapMoveEnabled` is
        `true`). Call `preventDefault()` synchronously inside the handler to
        block the drag from starting at all. Useful for per-item or
        per-condition gating (e.g. read-only items, locked model state) where
        letting the user begin a drag and then rejecting at drop time would
        feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target and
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
        (Space), or `MouseEvent`/`TouchEvent` for tap-move pickup.
        Consumers narrowing on type should use `instanceof`.
         *
         * @returns Whether or not to prevent the default action
         */
        fireDragStart(parameters?: CellGrid$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "CellGrid".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd(fn: (event: CellGrid$DragEndEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "CellGrid".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragEnd" event of this "CellGrid".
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
        detachDragEnd(fn: (event: CellGrid$DragEndEvent) => void, listener?: object): this;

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
         * @param [mParameters.browserEvent] The native event that ended the drag (same event types as
        `dragStart`, or `undefined` on implicit-cancel paths).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDragEnd(parameters?: CellGrid$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "CellGrid".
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
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested(fn: (event: CellGrid$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "CellGrid".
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
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dropRequested" event of this "CellGrid".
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
        detachDropRequested(fn: (event: CellGrid$DropRequestedEvent) => void, listener?: object): this;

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
         * @param [mParameters.sourceParent] The frame the dragged item came from, or `undefined` if
        it was at root level before the drop. UI5 metadata cannot
        express the absent case, so it is reported as `undefined`
        rather than `null`.
         * @param [mParameters.sourceParentKey] Domain key of the frame the item came from, under the
        same contract as `targetParentKey`.
         * @param [mParameters.targetParent] The destination frame's container item, or `undefined`
        for the root grid's frame. UI5 metadata cannot express
        the absent case, so it is reported as `undefined` rather
        than `null`. `targetColumn` / `targetRow` are interpreted
        in this frame's coordinate space.
         * @param [mParameters.targetParentKey] Domain key of the destination frame: the container
        item's `key` for an inner frame, the grid's own
        `key` for the root frame. Unlike `targetParent` this
        survives a model refresh that recreated the item
        instances, so it is what an asynchronous commit
        should carry.
         * @param [mParameters.targetColumn] Target 1-based column in the destination frame.
         * @param [mParameters.targetRow] Target 1-based row in the destination frame.
         * @param [mParameters.targetRotation] Target rotation in degrees (`0`, `90`, `180`, or `270`). Equals
        `draggedItem.getRotation()` for mouse and tap drops, or the
        tentative rotation chosen via `R` during a keyboard drag.
         * @param [mParameters.occupyingItems] Items occupying the target area within the destination frame.
         * @param [mParameters.action] The action the drop resolved to.
        
        - `"Move"`: within-frame move, no occupancy collision.
        - `"Swap"`: within-frame swap with an occupant.
        - `"Nest"`: cross-frame drop into a different container's inner grid.
        - `"Unnest"`: cross-frame drop back into the root frame.
        - `"Blocked"`: no commit (atomic target, cycle, dropFilter veto, or unresolved swap).
         * @param [mParameters.displacedPlacements] Planned destinations for each displaced item when `action`
        is `"Swap"`, or a `"Nest"` / `"Unnest"` onto a taken cell
        that resolved as an exchange. Order matches
        `occupyingItems`. Empty otherwise.
         * @param [mParameters.browserEvent] The native event that originated this action (same event
        types as `dragStart`).
         *
         * @returns Whether or not to prevent the default action
         */
        fireDropRequested(parameters?: CellGrid$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Attaches event handler "fn" to the "drop" event of this "CellGrid".
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, nest, and unnest actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
        `"Nest"`, `"Unnest"`, or `"Blocked"`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop(fn: (event: CellGrid$DropEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "drop" event of this "CellGrid".
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, nest, and unnest actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
        `"Nest"`, `"Unnest"`, or `"Blocked"`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "drop" event of this "CellGrid".
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, nest, and unnest actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
        `"Nest"`, `"Unnest"`, or `"Blocked"`.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDrop(fn: (event: CellGrid$DropEvent) => void, listener?: object): this;

        /**
         * Fires event "drop" to attached listeners.
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, nest, and unnest actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
        `"Nest"`, `"Unnest"`, or `"Blocked"`.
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
        for the root grid's frame.
         * @param [mParameters.targetParentKey] Domain key of the destination frame: the container
        item's `key` for an inner frame, the grid's own
        `key` for the root frame. Unlike `targetParent` this
        survives a model refresh that recreated the item
        instances, so it is what an asynchronous commit
        should carry.
         * @param [mParameters.targetColumn] Target 1-based column in the destination frame.
         * @param [mParameters.targetRow] Target 1-based row in the destination frame.
         * @param [mParameters.targetRotation] Target rotation in degrees (`0`, `90`, `180`, or `270`). Equals
        `draggedItem.getRotation()` for mouse and tap drops, or the
        tentative rotation chosen via `R` during a keyboard drag.
         * @param [mParameters.occupyingItems] Items that occupied the target area within the destination frame.
         * @param [mParameters.displacedPlacements] Destinations applied to each displaced item when the drop
        produced a swap or a cross-frame exchange. Order matches
        `occupyingItems`. Empty otherwise.
         * @param [mParameters.action] The outcome of the resolution. Mirrors the value passed
        in `dropRequested`.
         * @param [mParameters.result] The outcome of the drop
         * @param [mParameters.browserEvent] The native event that originated this action (same event
        types as `dragStart`).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDrop(parameters?: CellGrid$DropEventParameters): this;

        // event: rotateRequested

        /**
         * Attaches event handler "fn" to the "rotateRequested" event of this "CellGrid".
         *
         * Fired when a keyboard item rotation is requested (pressing `R` on a
        focused item when `rotateEnabled` is `true` and `item.getRotatable()`
        is `true`; rotation is keyboard-only and not available during an
        HTML5 mouse drag). Call `preventDefault()` synchronously inside the
        handler to deny the rotation. Any `NearestFit` shift candidate is
        vetted by `dropFilter` before this event fires.
        
        When not prevented and `autoUpdate` is `true`, the control
        applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
        shifted the item) directly, then fires `rotate`. When `autoUpdate`
        is `false`, the consumer applies the update from `rotate` (or from
        this handler).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotateRequested(fn: (event: CellGrid$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "rotateRequested" event of this "CellGrid".
         *
         * Fired when a keyboard item rotation is requested (pressing `R` on a
        focused item when `rotateEnabled` is `true` and `item.getRotatable()`
        is `true`; rotation is keyboard-only and not available during an
        HTML5 mouse drag). Call `preventDefault()` synchronously inside the
        handler to deny the rotation. Any `NearestFit` shift candidate is
        vetted by `dropFilter` before this event fires.
        
        When not prevented and `autoUpdate` is `true`, the control
        applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
        shifted the item) directly, then fires `rotate`. When `autoUpdate`
        is `false`, the consumer applies the update from `rotate` (or from
        this handler).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotateRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$RotateRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "rotateRequested" event of this "CellGrid".
         *
         * Fired when a keyboard item rotation is requested (pressing `R` on a
        focused item when `rotateEnabled` is `true` and `item.getRotatable()`
        is `true`; rotation is keyboard-only and not available during an
        HTML5 mouse drag). Call `preventDefault()` synchronously inside the
        handler to deny the rotation. Any `NearestFit` shift candidate is
        vetted by `dropFilter` before this event fires.
        
        When not prevented and `autoUpdate` is `true`, the control
        applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
        shifted the item) directly, then fires `rotate`. When `autoUpdate`
        is `false`, the consumer applies the update from `rotate` (or from
        this handler).
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachRotateRequested(fn: (event: CellGrid$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "rotateRequested" to attached listeners.
         *
         * Fired when a keyboard item rotation is requested (pressing `R` on a
        focused item when `rotateEnabled` is `true` and `item.getRotatable()`
        is `true`; rotation is keyboard-only and not available during an
        HTML5 mouse drag). Call `preventDefault()` synchronously inside the
        handler to deny the rotation. Any `NearestFit` shift candidate is
        vetted by `dropFilter` before this event fires.
        
        When not prevented and `autoUpdate` is `true`, the control
        applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
        shifted the item) directly, then fires `rotate`. When `autoUpdate`
        is `false`, the consumer applies the update from `rotate` (or from
        this handler).
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The item being rotated
         * @param [mParameters.oldRotation] Rotation before the change
         * @param [mParameters.newRotation] Requested new rotation
         * @param [mParameters.oldColumn] 1-based column before rotation
         * @param [mParameters.oldRow] 1-based row before rotation
         * @param [mParameters.newColumn] Target 1-based column after rotation. Equals `oldColumn`
        unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         * @param [mParameters.newRow] Target 1-based row after rotation. Equals `oldRow`
        unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         * @param [mParameters.browserEvent] The native event that originated this rotation: the `KeyboardEvent`
        of the R key.
         *
         * @returns Whether or not to prevent the default action
         */
        fireRotateRequested(parameters?: CellGrid$RotateRequestedEventParameters): boolean;

        // event: rotate

        /**
         * Attaches event handler "fn" to the "rotate" event of this "CellGrid".
         *
         * Fired after a keyboard item rotation has been processed (either
        auto-applied by the control when `autoUpdate` is `true`, or left
        to the consumer when `autoUpdate` is `false`). Does not fire when
        `rotateRequested` was prevented or the rotation was blocked.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotate(fn: (event: CellGrid$RotateEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "rotate" event of this "CellGrid".
         *
         * Fired after a keyboard item rotation has been processed (either
        auto-applied by the control when `autoUpdate` is `true`, or left
        to the consumer when `autoUpdate` is `false`). Does not fire when
        `rotateRequested` was prevented or the rotation was blocked.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotate<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$RotateEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "rotate" event of this "CellGrid".
         *
         * Fired after a keyboard item rotation has been processed (either
        auto-applied by the control when `autoUpdate` is `true`, or left
        to the consumer when `autoUpdate` is `false`). Does not fire when
        `rotateRequested` was prevented or the rotation was blocked.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachRotate(fn: (event: CellGrid$RotateEvent) => void, listener?: object): this;

        /**
         * Fires event "rotate" to attached listeners.
         *
         * Fired after a keyboard item rotation has been processed (either
        auto-applied by the control when `autoUpdate` is `true`, or left
        to the consumer when `autoUpdate` is `false`). Does not fire when
        `rotateRequested` was prevented or the rotation was blocked.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The rotated item
         * @param [mParameters.oldRotation] Rotation before the change
         * @param [mParameters.newRotation] New rotation (already applied on the item when `autoUpdate` is `true`)
         * @param [mParameters.oldColumn] 1-based column before rotation
         * @param [mParameters.oldRow] 1-based row before rotation
         * @param [mParameters.newColumn] New 1-based column (already applied on the item when `autoUpdate` is `true`)
         * @param [mParameters.newRow] New 1-based row (already applied on the item when `autoUpdate` is `true`)
         * @param [mParameters.browserEvent] The native event that originated this rotation: the `KeyboardEvent`
        of the R key.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireRotate(parameters?: CellGrid$RotateEventParameters): this;

        // event: resizeRequested

        /**
         * Attaches event handler "fn" to the "resizeRequested" event of this "CellGrid".
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResizeRequested(fn: (event: CellGrid$ResizeRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "resizeRequested" event of this "CellGrid".
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResizeRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$ResizeRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "resizeRequested" event of this "CellGrid".
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable`.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachResizeRequested(fn: (event: CellGrid$ResizeRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "resizeRequested" to attached listeners.
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable`.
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
        fireResizeRequested(parameters?: CellGrid$ResizeRequestedEventParameters): boolean;

        // event: resize

        /**
         * Attaches event handler "fn" to the "resize" event of this "CellGrid".
         *
         * Fired after a resize has been processed (either auto-applied by the
        control, or left to the consumer when `autoUpdate` is
        `false`). Does not fire when `resizeRequested` was prevented or the
        gesture was blocked.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResize(fn: (event: CellGrid$ResizeEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "resize" event of this "CellGrid".
         *
         * Fired after a resize has been processed (either auto-applied by the
        control, or left to the consumer when `autoUpdate` is
        `false`). Does not fire when `resizeRequested` was prevented or the
        gesture was blocked.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResize<CustomDataType extends object>(data: CustomDataType, fn: (event: CellGrid$ResizeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "resize" event of this "CellGrid".
         *
         * Fired after a resize has been processed (either auto-applied by the
        control, or left to the consumer when `autoUpdate` is
        `false`). Does not fire when `resizeRequested` was prevented or the
        gesture was blocked.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachResize(fn: (event: CellGrid$ResizeEvent) => void, listener?: object): this;

        /**
         * Fires event "resize" to attached listeners.
         *
         * Fired after a resize has been processed (either auto-applied by the
        control, or left to the consumer when `autoUpdate` is
        `false`). Does not fire when `resizeRequested` was prevented or the
        gesture was blocked.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The resized item
         * @param [mParameters.oldColumnSpan] Column span before the resize
         * @param [mParameters.oldRowSpan] Row span before the resize
         * @param [mParameters.newColumnSpan] New column span (already applied on the item when `autoUpdate` is `true`)
         * @param [mParameters.newRowSpan] New row span (already applied on the item when `autoUpdate` is `true`)
         * @param [mParameters.browserEvent] The native event that originated this commit. Pointer event
        for mouse commits, `KeyboardEvent` for keyboard commits.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireResize(parameters?: CellGrid$ResizeEventParameters): this;
    }

    /**
     * Interface describing the parameters of CellGrid's 'press' event.
     * Fired when a grid cell is clicked, tapped, or activated from the
    keyboard (Enter, and Space when `dragDropEnabled` is `false`).
    When the click lands on an item (including spanning, rotated, or
    nested items), `column` and `row` report that item's logical anchor
    (`item.getColumn()` / `item.getRow()`) in its own frame, matching
    `sap.m.List#itemPress` semantics. Clicking a nested container's
    empty inner space reports the container item itself; clicking a
    nested child reports the child item. For root-frame empty-cell hits,
    `item` is omitted (the parameter is `undefined`) and `column` / `row`
    are the pixel-mapped logical coordinates of the clicked cell.
    Suppressed on movable items while `tapMoveEnabled` is active (taps
    start or complete a two-tap move instead).
     */
    export interface CellGrid$PressEventParameters {

        /**
         * 1-based logical column. Equals `item.getColumn()` when an item was hit.
         */
        column?: number;

        /**
         * 1-based logical row. Equals `item.getRow()` when an item was hit.
         */
        row?: number;

        /**
         * The CellGridItem at this position, or `undefined` for empty-cell hits.
         */
        item?: CellGridItem;

        /**
         * The native browser event
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start, keyboard
    pickup via Space, or tap-move first tap when `tapMoveEnabled` is
    `true`). Call `preventDefault()` synchronously inside the handler to
    block the drag from starting at all. Useful for per-item or
    per-condition gating (e.g. read-only items, locked model state) where
    letting the user begin a drag and then rejecting at drop time would
    feel late.
    
    Not fired for items whose `movable` property is `false`. Prefer that
    bindable property for per-item gating over filtering in this handler;
    its drop-side counterpart `displaceable` covers swap-target and
    multi-item displacement cases that event-level filtering cannot express.
     */
    export interface CellGrid$DragStartEventParameters {

        /**
         * The item being picked up
         */
        draggedItem?: CellGridItem;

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
        (Space), or `MouseEvent`/`TouchEvent` for tap-move pickup.
        Consumers narrowing on type should use `instanceof`.
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'dragEnd' event.
     * Fired when a drag operation ends, whether it completed in a drop
    or was cancelled. Symmetric counterpart to `dragStart`. Useful
    for cleaning up visual state (highlights, dimmed zones) the
    consumer set up on `dragStart`.
     */
    export interface CellGrid$DragEndEventParameters {

        /**
         * The item that was being dragged
         */
        draggedItem?: CellGridItem;

        /**
         * The native event that ended the drag (same event types as
        `dragStart`, or `undefined` on implicit-cancel paths).
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'dropRequested' event.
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
    export interface CellGrid$DropRequestedEventParameters {

        /**
         * The item being dragged
         */
        draggedItem?: CellGridItem;

        /**
         * The frame the dragged item came from, or `undefined` if
        it was at root level before the drop. UI5 metadata cannot
        express the absent case, so it is reported as `undefined`
        rather than `null`.
         */
        sourceParent?: CellGridItem;

        /**
         * Domain key of the frame the item came from, under the
        same contract as `targetParentKey`.
         */
        sourceParentKey?: string;

        /**
         * The destination frame's container item, or `undefined`
        for the root grid's frame. UI5 metadata cannot express
        the absent case, so it is reported as `undefined` rather
        than `null`. `targetColumn` / `targetRow` are interpreted
        in this frame's coordinate space.
         */
        targetParent?: CellGridItem;

        /**
         * Domain key of the destination frame: the container
        item's `key` for an inner frame, the grid's own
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
         * Target rotation in degrees (`0`, `90`, `180`, or `270`). Equals
        `draggedItem.getRotation()` for mouse and tap drops, or the
        tentative rotation chosen via `R` during a keyboard drag.
         */
        targetRotation?: Rotation;

        /**
         * Items occupying the target area within the destination frame.
         */
        occupyingItems?: CellGridItem[];

        /**
         * The action the drop resolved to.
        
        - `"Move"`: within-frame move, no occupancy collision.
        - `"Swap"`: within-frame swap with an occupant.
        - `"Nest"`: cross-frame drop into a different container's inner grid.
        - `"Unnest"`: cross-frame drop back into the root frame.
        - `"Blocked"`: no commit (atomic target, cycle, dropFilter veto, or unresolved swap).
         */
        action?: DropAction;

        /**
         * Planned destinations for each displaced item when `action`
        is `"Swap"`, or a `"Nest"` / `"Unnest"` onto a taken cell
        that resolved as an exchange. Order matches
        `occupyingItems`. Empty otherwise.
         */
        displacedPlacements?: DisplacementPlacement[];

        /**
         * The native event that originated this action (same event
        types as `dragStart`).
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'drop' event.
     * Fired after a drop action has been processed (or denied). The
    `result` payload reports `success: true` for committed move,
    swap, nest, and unnest actions; `success: false` for blocked
    actions and consumer denials. The drop's intended action mirrors
    the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
    `"Nest"`, `"Unnest"`, or `"Blocked"`.
     */
    export interface CellGrid$DropEventParameters {

        /**
         * The item that was dragged
         */
        draggedItem?: CellGridItem;

        /**
         * The frame the dragged item came from, or `undefined` if
        it was at root level before the drop. UI5 metadata cannot
        express the absent case, so it is reported as `undefined`
        rather than `null`.
         */
        sourceParent?: CellGridItem;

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
        for the root grid's frame.
         */
        targetParent?: CellGridItem;

        /**
         * Domain key of the destination frame: the container
        item's `key` for an inner frame, the grid's own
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
         * Target rotation in degrees (`0`, `90`, `180`, or `270`). Equals
        `draggedItem.getRotation()` for mouse and tap drops, or the
        tentative rotation chosen via `R` during a keyboard drag.
         */
        targetRotation?: Rotation;

        /**
         * Items that occupied the target area within the destination frame.
         */
        occupyingItems?: CellGridItem[];

        /**
         * Destinations applied to each displaced item when the drop
        produced a swap or a cross-frame exchange. Order matches
        `occupyingItems`. Empty otherwise.
         */
        displacedPlacements?: DisplacementPlacement[];

        /**
         * The outcome of the resolution. Mirrors the value passed
        in `dropRequested`.
         */
        action?: DropAction;

        /**
         * The outcome of the drop
         */
        result?: CellGridDragResult;

        /**
         * The native event that originated this action (same event
        types as `dragStart`).
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'rotateRequested' event.
     * Fired when a keyboard item rotation is requested (pressing `R` on a
    focused item when `rotateEnabled` is `true` and `item.getRotatable()`
    is `true`; rotation is keyboard-only and not available during an
    HTML5 mouse drag). Call `preventDefault()` synchronously inside the
    handler to deny the rotation. Any `NearestFit` shift candidate is
    vetted by `dropFilter` before this event fires.
    
    When not prevented and `autoUpdate` is `true`, the control
    applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
    shifted the item) directly, then fires `rotate`. When `autoUpdate`
    is `false`, the consumer applies the update from `rotate` (or from
    this handler).
     */
    export interface CellGrid$RotateRequestedEventParameters {

        /**
         * The item being rotated
         */
        item?: CellGridItem;

        /**
         * Rotation before the change
         */
        oldRotation?: Rotation;

        /**
         * Requested new rotation
         */
        newRotation?: Rotation;

        /**
         * 1-based column before rotation
         */
        oldColumn?: number;

        /**
         * 1-based row before rotation
         */
        oldRow?: number;

        /**
         * Target 1-based column after rotation. Equals `oldColumn`
        unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         */
        newColumn?: number;

        /**
         * Target 1-based row after rotation. Equals `oldRow`
        unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         */
        newRow?: number;

        /**
         * The native event that originated this rotation: the `KeyboardEvent`
        of the R key.
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'rotate' event.
     * Fired after a keyboard item rotation has been processed (either
    auto-applied by the control when `autoUpdate` is `true`, or left
    to the consumer when `autoUpdate` is `false`). Does not fire when
    `rotateRequested` was prevented or the rotation was blocked.
     */
    export interface CellGrid$RotateEventParameters {

        /**
         * The rotated item
         */
        item?: CellGridItem;

        /**
         * Rotation before the change
         */
        oldRotation?: Rotation;

        /**
         * New rotation (already applied on the item when `autoUpdate` is `true`)
         */
        newRotation?: Rotation;

        /**
         * 1-based column before rotation
         */
        oldColumn?: number;

        /**
         * 1-based row before rotation
         */
        oldRow?: number;

        /**
         * New 1-based column (already applied on the item when `autoUpdate` is `true`)
         */
        newColumn?: number;

        /**
         * New 1-based row (already applied on the item when `autoUpdate` is `true`)
         */
        newRow?: number;

        /**
         * The native event that originated this rotation: the `KeyboardEvent`
        of the R key.
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'resizeRequested' event.
     * Fired before a resize is committed. Call `preventDefault()` to deny.
    
    Only fires for valid commits: blocked footprints (collisions with
    existing items or the grid edge) abort at the indicator
    stage and never reach this event.
    
    `preventDefault()` must be called synchronously inside the handler.
    UI5 evaluates the prevent-default flag the moment the handler returns;
    calling `preventDefault()` after `await` (or from a `setTimeout`)
    commits the resize regardless. Resolve any async permission check
    before the gesture commits, or gate via `resizable`.
     */
    export interface CellGrid$ResizeRequestedEventParameters {

        /**
         * The item being resized
         */
        item?: CellGridItem;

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
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of CellGrid's 'resize' event.
     * Fired after a resize has been processed (either auto-applied by the
    control, or left to the consumer when `autoUpdate` is
    `false`). Does not fire when `resizeRequested` was prevented or the
    gesture was blocked.
     */
    export interface CellGrid$ResizeEventParameters {

        /**
         * The resized item
         */
        item?: CellGridItem;

        /**
         * Column span before the resize
         */
        oldColumnSpan?: number;

        /**
         * Row span before the resize
         */
        oldRowSpan?: number;

        /**
         * New column span (already applied on the item when `autoUpdate` is `true`)
         */
        newColumnSpan?: number;

        /**
         * New row span (already applied on the item when `autoUpdate` is `true`)
         */
        newRowSpan?: number;

        /**
         * The native event that originated this commit. Pointer event
        for mouse commits, `KeyboardEvent` for keyboard commits.
         */
        browserEvent?: object | null;
    }

    /**
     * Type describing the CellGrid's 'press' event.
     * Fired when a grid cell is clicked, tapped, or activated from the
    keyboard (Enter, and Space when `dragDropEnabled` is `false`).
    When the click lands on an item (including spanning, rotated, or
    nested items), `column` and `row` report that item's logical anchor
    (`item.getColumn()` / `item.getRow()`) in its own frame, matching
    `sap.m.List#itemPress` semantics. Clicking a nested container's
    empty inner space reports the container item itself; clicking a
    nested child reports the child item. For root-frame empty-cell hits,
    `item` is omitted (the parameter is `undefined`) and `column` / `row`
    are the pixel-mapped logical coordinates of the clicked cell.
    Suppressed on movable items while `tapMoveEnabled` is active (taps
    start or complete a two-tap move instead).
     */
    export type CellGrid$PressEvent = Event<CellGrid$PressEventParameters>;

    /**
     * Type describing the CellGrid's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start, keyboard
    pickup via Space, or tap-move first tap when `tapMoveEnabled` is
    `true`). Call `preventDefault()` synchronously inside the handler to
    block the drag from starting at all. Useful for per-item or
    per-condition gating (e.g. read-only items, locked model state) where
    letting the user begin a drag and then rejecting at drop time would
    feel late.
    
    Not fired for items whose `movable` property is `false`. Prefer that
    bindable property for per-item gating over filtering in this handler;
    its drop-side counterpart `displaceable` covers swap-target and
    multi-item displacement cases that event-level filtering cannot express.
     */
    export type CellGrid$DragStartEvent = Event<CellGrid$DragStartEventParameters>;

    /**
     * Type describing the CellGrid's 'dragEnd' event.
     * Fired when a drag operation ends, whether it completed in a drop
    or was cancelled. Symmetric counterpart to `dragStart`. Useful
    for cleaning up visual state (highlights, dimmed zones) the
    consumer set up on `dragStart`.
     */
    export type CellGrid$DragEndEvent = Event<CellGrid$DragEndEventParameters>;

    /**
     * Type describing the CellGrid's 'dropRequested' event.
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
    export type CellGrid$DropRequestedEvent = Event<CellGrid$DropRequestedEventParameters>;

    /**
     * Type describing the CellGrid's 'drop' event.
     * Fired after a drop action has been processed (or denied). The
    `result` payload reports `success: true` for committed move,
    swap, nest, and unnest actions; `success: false` for blocked
    actions and consumer denials. The drop's intended action mirrors
    the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
    `"Nest"`, `"Unnest"`, or `"Blocked"`.
     */
    export type CellGrid$DropEvent = Event<CellGrid$DropEventParameters>;

    /**
     * Type describing the CellGrid's 'rotateRequested' event.
     * Fired when a keyboard item rotation is requested (pressing `R` on a
    focused item when `rotateEnabled` is `true` and `item.getRotatable()`
    is `true`; rotation is keyboard-only and not available during an
    HTML5 mouse drag). Call `preventDefault()` synchronously inside the
    handler to deny the rotation. Any `NearestFit` shift candidate is
    vetted by `dropFilter` before this event fires.
    
    When not prevented and `autoUpdate` is `true`, the control
    applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
    shifted the item) directly, then fires `rotate`. When `autoUpdate`
    is `false`, the consumer applies the update from `rotate` (or from
    this handler).
     */
    export type CellGrid$RotateRequestedEvent = Event<CellGrid$RotateRequestedEventParameters>;

    /**
     * Type describing the CellGrid's 'rotate' event.
     * Fired after a keyboard item rotation has been processed (either
    auto-applied by the control when `autoUpdate` is `true`, or left
    to the consumer when `autoUpdate` is `false`). Does not fire when
    `rotateRequested` was prevented or the rotation was blocked.
     */
    export type CellGrid$RotateEvent = Event<CellGrid$RotateEventParameters>;

    /**
     * Type describing the CellGrid's 'resizeRequested' event.
     * Fired before a resize is committed. Call `preventDefault()` to deny.
    
    Only fires for valid commits: blocked footprints (collisions with
    existing items or the grid edge) abort at the indicator
    stage and never reach this event.
    
    `preventDefault()` must be called synchronously inside the handler.
    UI5 evaluates the prevent-default flag the moment the handler returns;
    calling `preventDefault()` after `await` (or from a `setTimeout`)
    commits the resize regardless. Resolve any async permission check
    before the gesture commits, or gate via `resizable`.
     */
    export type CellGrid$ResizeRequestedEvent = Event<CellGrid$ResizeRequestedEventParameters>;

    /**
     * Type describing the CellGrid's 'resize' event.
     * Fired after a resize has been processed (either auto-applied by the
    control, or left to the consumer when `autoUpdate` is
    `false`). Does not fire when `resizeRequested` was prevented or the
    gesture was blocked.
     */
    export type CellGrid$ResizeEvent = Event<CellGrid$ResizeEventParameters>;
}
