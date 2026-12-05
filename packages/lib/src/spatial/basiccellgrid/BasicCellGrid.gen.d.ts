import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";
import DropAction from "ui5/misc/util/spatial/DropAction";
import BasicCellGridDragResult from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridDragResult";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/spatial/CornerShape";
import { TextAlign } from "sap/ui/core/library";
import CSSGridTrack from "ui5/misc/util/spatial/CSSGridTrack";
import Accent from "ui5/misc/util/spatial/Accent";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./BasicCellGrid" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BasicCellGridSettings extends $ControlSettings {

        /**
         * Pass-through domain key of the grid (this control's own identity
        in the consumer's model). The library does not interpret it,
        render it to the DOM, or include it in event payloads; read it via
        `getKey()` in a drop handler committing against a service so the
        destination grid can be named without plumbing the key out of band.
         */
        key?: string | PropertyBindingInfo;

        /**
         * Width of the BasicCellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit (`fit-content`)
        or stretches to its parent when `cellWidth` is flexible (`1fr`, `%`).
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the BasicCellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit (`fit-content`)
        or stretches to its parent when `cellHeight` is flexible (`1fr`, `%`).
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag.
         */
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the BasicCellGrid shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilBasicCellGrid-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag.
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
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`, `"5rem"`).
        Wrapped in `minmax(0, …)` unless the value already contains `minmax` or `fit-content`
        so tracks shrink proportionally instead of overflowing a narrow container.
        Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
        parent unless `width` (or an ancestor width) is constrained.
         */
        cellWidth?: CSSGridTrack | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`, `"1fr"`, `"auto"`).
        Uses the same `minmax(0, …)` clamping semantics as `cellWidth`.
        Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
        parent unless `height` (or an ancestor height) is constrained.
         */
        cellHeight?: CSSGridTrack | PropertyBindingInfo | `{${string}}`;

        /**
         * Gap between grid cells (CSS length).
         */
        gap?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Accent variant for the container surface.
         */
        accent?: Accent | PropertyBindingInfo | `{${string}}`;

        /**
         * Master switch for drag-and-drop. When `true`, enables pointer and keyboard
        drag-and-drop (pressing `Space` on a focused movable cell switches from
        firing `press` to keyboard drag pickup) and activates `dropSwapEnabled`,
        `dropFilter`, `autoUpdate`, and per-item `BasicCellGridItem.movable` /
        `displaceable`. Flipping this to `false` mid-drag aborts a running mouse
        drag without firing `dragEnd`; keyboard drags are cancelled and do fire it.
         */
        dragDropEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Only effective when `dragDropEnabled` is `true`, and skipped on
        targets that are already structurally `"Blocked"` (out of bounds,
        collision without `dropSwapEnabled`, or non-displaceable occupant).
        Can be bound declaratively in XML views (`dropFilter=".onDropFilter"`).
        
        Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "Blocked". For mouse drops the dropRequested
        event still fires with `action: "Blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is
        on the table.
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether dropping onto an occupied cell swaps positions (requires
        `dragDropEnabled="true"`). Swapping is limited to a single colliding
        occupant: hitting multiple occupants or an occupant with
        `displaceable="false"` resolves to `"Blocked"`. For multi-span items,
        if the displaced occupant does not fit at the dragged item's exact
        anchor, the grid searches shifted anchors within the vacated footprint.
         */
        dropSwapEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether a committed drop writes the new positions onto the
        items (requires `dragDropEnabled`). Default `true`: the dragged
        item and any displaced occupant get `setColumn` / `setRow` as
        soon as the drop resolves.
        
        Set `false` when the bound entity is not updatable. The
        `dropRequested` and `drop` events still fire with the
        resolved destination, and the consumer commits through
        whatever write the service does offer, then refreshes the
        binding. Without it, a read-only service forces the consumer
        to revert the control's own write on every drop.
         */
        autoUpdate?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        showDebugGrid?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        items?: BasicCellGridItem[] | BasicCellGridItem | AggregationBindingInfo | `{${string}}`;

        /**
         * External controls whose text labels the grid's `role=region` shell landmark.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
        When activated on an item, `column` and `row` report the item's
        logical anchor (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         */
        press?: (event: BasicCellGrid$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` synchronously inside the
        handler to block the drag from starting at all. Useful for per-item
        or per-condition gating (e.g. read-only items, locked model state)
        where letting the user begin a drag and then rejecting at drop time
        would feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target blocking.
         */
        dragStart?: (event: BasicCellGrid$DragStartEvent) => void;

        /**
         * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
         */
        dragEnd?: (event: BasicCellGrid$DragEndEvent) => void;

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
        dropRequested?: (event: BasicCellGrid$DropRequestedEvent) => void;

        /**
         * Fired after a drop operation has been evaluated and committed (or
        rejected). The `result` payload reports `success: true` for committed
        `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
        actions and consumer `dropRequested.preventDefault()` denials. When
        `autoUpdate` is `false`, `result.success` is still `true` for allowed
        drops while the consumer is responsible for writing the new positions.
         */
        drop?: (event: BasicCellGrid$DropEvent) => void;
    }

    export default interface BasicCellGrid {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Pass-through domain key of the grid (this control's own identity
        in the consumer's model). The library does not interpret it,
        render it to the DOM, or include it in event payloads; read it via
        `getKey()` in a drop handler committing against a service so the
        destination grid can be named without plumbing the key out of band.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Pass-through domain key of the grid (this control's own identity
        in the consumer's model). The library does not interpret it,
        render it to the DOM, or include it in event payloads; read it via
        `getKey()` in a drop handler committing against a service so the
        destination grid can be named without plumbing the key out of band.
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
         * Width of the BasicCellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit (`fit-content`)
        or stretches to its parent when `cellWidth` is flexible (`1fr`, `%`).
         *
         * Default value is: ""
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Width of the BasicCellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit (`fit-content`)
        or stretches to its parent when `cellWidth` is flexible (`1fr`, `%`).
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
         * Height of the BasicCellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit (`fit-content`)
        or stretches to its parent when `cellHeight` is flexible (`1fr`, `%`).
         *
         * Default value is: ""
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * Height of the BasicCellGrid container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit (`fit-content`)
        or stretches to its parent when `cellHeight` is flexible (`1fr`, `%`).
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
        Changing this cancels any active keyboard drag.
         *
         * Default value is: 1
         * @returns Value of property "columns"
         */
        getColumns(): number;

        /**
         * Sets a new value for property "columns".
         *
         * Number of columns in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag.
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
         * Corner shape of the BasicCellGrid shell and each cell.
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
         * Corner shape of the BasicCellGrid shell and each cell.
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
        the `--ui5MiscUtilBasicCellGrid-headerAlign` CSS custom property.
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
        the `--ui5MiscUtilBasicCellGrid-headerAlign` CSS custom property.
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
        Changing this cancels any active keyboard drag.
         *
         * Default value is: 1
         * @returns Value of property "rows"
         */
        getRows(): number;

        /**
         * Sets a new value for property "rows".
         *
         * Number of rows in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
        Changing this cancels any active keyboard drag.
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
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`, `"5rem"`).
        Wrapped in `minmax(0, …)` unless the value already contains `minmax` or `fit-content`
        so tracks shrink proportionally instead of overflowing a narrow container.
        Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
        parent unless `width` (or an ancestor width) is constrained.
         *
         * Default value is: "1fr"
         * @returns Value of property "cellWidth"
         */
        getCellWidth(): CSSGridTrack;

        /**
         * Sets a new value for property "cellWidth".
         *
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`, `"5rem"`).
        Wrapped in `minmax(0, …)` unless the value already contains `minmax` or `fit-content`
        so tracks shrink proportionally instead of overflowing a narrow container.
        Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
        parent unless `width` (or an ancestor width) is constrained.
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
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`, `"1fr"`, `"auto"`).
        Uses the same `minmax(0, …)` clamping semantics as `cellWidth`.
        Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
        parent unless `height` (or an ancestor height) is constrained.
         *
         * Default value is: "5rem"
         * @returns Value of property "cellHeight"
         */
        getCellHeight(): CSSGridTrack;

        /**
         * Sets a new value for property "cellHeight".
         *
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`, `"1fr"`, `"auto"`).
        Uses the same `minmax(0, …)` clamping semantics as `cellWidth`.
        Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
        parent unless `height` (or an ancestor height) is constrained.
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
         * Gap between grid cells (CSS length).
         *
         * Default value is: "0.25rem"
         * @returns Value of property "gap"
         */
        getGap(): CSSSize;

        /**
         * Sets a new value for property "gap".
         *
         * Gap between grid cells (CSS length).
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

        // property: dragDropEnabled

        /**
         * Gets current value of property "dragDropEnabled".
         *
         * Master switch for drag-and-drop. When `true`, enables pointer and keyboard
        drag-and-drop (pressing `Space` on a focused movable cell switches from
        firing `press` to keyboard drag pickup) and activates `dropSwapEnabled`,
        `dropFilter`, `autoUpdate`, and per-item `BasicCellGridItem.movable` /
        `displaceable`. Flipping this to `false` mid-drag aborts a running mouse
        drag without firing `dragEnd`; keyboard drags are cancelled and do fire it.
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
        firing `press` to keyboard drag pickup) and activates `dropSwapEnabled`,
        `dropFilter`, `autoUpdate`, and per-item `BasicCellGridItem.movable` /
        `displaceable`. Flipping this to `false` mid-drag aborts a running mouse
        drag without firing `dragEnd`; keyboard drags are cancelled and do fire it.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [dragDropEnabled=false] New value for property "dragDropEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDragDropEnabled(dragDropEnabled: boolean): this;

        // property: dropFilter

        /**
         * Gets current value of property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Only effective when `dragDropEnabled` is `true`, and skipped on
        targets that are already structurally `"Blocked"` (out of bounds,
        collision without `dropSwapEnabled`, or non-displaceable occupant).
        Can be bound declaratively in XML views (`dropFilter=".onDropFilter"`).
        
        Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "Blocked". For mouse drops the dropRequested
        event still fires with `action: "Blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is
        on the table.
         *
         * @returns Value of property "dropFilter"
         */
        getDropFilter(): Function | null;

        /**
         * Sets a new value for property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Only effective when `dragDropEnabled` is `true`, and skipped on
        targets that are already structurally `"Blocked"` (out of bounds,
        collision without `dropSwapEnabled`, or non-displaceable occupant).
        Can be bound declaratively in XML views (`dropFilter=".onDropFilter"`).
        
        Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "Blocked". For mouse drops the dropRequested
        event still fires with `action: "Blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is
        on the table.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * @param dropFilter New value for property "dropFilter"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDropFilter(dropFilter: Function | null): this;

        // property: dropSwapEnabled

        /**
         * Gets current value of property "dropSwapEnabled".
         *
         * Whether dropping onto an occupied cell swaps positions (requires
        `dragDropEnabled="true"`). Swapping is limited to a single colliding
        occupant: hitting multiple occupants or an occupant with
        `displaceable="false"` resolves to `"Blocked"`. For multi-span items,
        if the displaced occupant does not fit at the dragged item's exact
        anchor, the grid searches shifted anchors within the vacated footprint.
         *
         * Default value is: false
         * @returns Value of property "dropSwapEnabled"
         */
        getDropSwapEnabled(): boolean;

        /**
         * Sets a new value for property "dropSwapEnabled".
         *
         * Whether dropping onto an occupied cell swaps positions (requires
        `dragDropEnabled="true"`). Swapping is limited to a single colliding
        occupant: hitting multiple occupants or an occupant with
        `displaceable="false"` resolves to `"Blocked"`. For multi-span items,
        if the displaced occupant does not fit at the dragged item's exact
        anchor, the grid searches shifted anchors within the vacated footprint.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [dropSwapEnabled=false] New value for property "dropSwapEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDropSwapEnabled(dropSwapEnabled: boolean): this;

        // property: autoUpdate

        /**
         * Gets current value of property "autoUpdate".
         *
         * Whether a committed drop writes the new positions onto the
        items (requires `dragDropEnabled`). Default `true`: the dragged
        item and any displaced occupant get `setColumn` / `setRow` as
        soon as the drop resolves.
        
        Set `false` when the bound entity is not updatable. The
        `dropRequested` and `drop` events still fire with the
        resolved destination, and the consumer commits through
        whatever write the service does offer, then refreshes the
        binding. Without it, a read-only service forces the consumer
        to revert the control's own write on every drop.
         *
         * Default value is: true
         * @returns Value of property "autoUpdate"
         */
        getAutoUpdate(): boolean;

        /**
         * Sets a new value for property "autoUpdate".
         *
         * Whether a committed drop writes the new positions onto the
        items (requires `dragDropEnabled`). Default `true`: the dragged
        item and any displaced occupant get `setColumn` / `setRow` as
        soon as the drop resolves.
        
        Set `false` when the bound entity is not updatable. The
        `dropRequested` and `drop` events still fire with the
        resolved destination, and the consumer commits through
        whatever write the service does offer, then refreshes the
        binding. Without it, a read-only service forces the consumer
        to revert the control's own write on every drop.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [autoUpdate=true] New value for property "autoUpdate"
         * @returns Reference to "this" in order to allow method chaining
         */
        setAutoUpdate(autoUpdate: boolean): this;

        // property: showDebugGrid

        /**
         * Gets current value of property "showDebugGrid".
         *
         * Whether to show a debug grid overlay visualizing all cell positions
         *
         * Default value is: false
         * @returns Value of property "showDebugGrid"
         */
        getShowDebugGrid(): boolean;

        /**
         * Sets a new value for property "showDebugGrid".
         *
         * Whether to show a debug grid overlay visualizing all cell positions
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [showDebugGrid=false] New value for property "showDebugGrid"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowDebugGrid(showDebugGrid: boolean): this;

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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        getItems(): BasicCellGridItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: BasicCellGridItem): this;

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
        insertItem(items: BasicCellGridItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | BasicCellGridItem): BasicCellGridItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Items displayed in the grid (default aggregation).
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): BasicCellGridItem[];

        /**
         * Checks for the provided "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: BasicCellGridItem): number;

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
         * Attaches event handler "fn" to the "press" event of this "BasicCellGrid".
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
        When activated on an item, `column` and `row` report the item's
        logical anchor (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress(fn: (event: BasicCellGrid$PressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "press" event of this "BasicCellGrid".
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
        When activated on an item, `column` and `row` report the item's
        logical anchor (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicCellGrid$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "press" event of this "BasicCellGrid".
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
        When activated on an item, `column` and `row` report the item's
        logical anchor (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPress(fn: (event: BasicCellGrid$PressEvent) => void, listener?: object): this;

        /**
         * Fires event "press" to attached listeners.
         *
         * Fired when a grid cell is clicked, tapped, or activated from the
        keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
        When activated on an item, `column` and `row` report the item's
        logical anchor (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.column] 1-based logical column. Equals `item.getColumn()` when an item was hit.
         * @param [mParameters.row] 1-based logical row. Equals `item.getRow()` when an item was hit.
         * @param [mParameters.item] The BasicCellGridItem at this position, or `undefined` for empty-cell hits.
         * @param [mParameters.browserEvent] The native browser event (`MouseEvent | TouchEvent | PointerEvent | KeyboardEvent`).
        Consumers narrowing on type should use `instanceof`.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        firePress(parameters?: BasicCellGrid$PressEventParameters): this;

        // event: dragStart

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "BasicCellGrid".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` synchronously inside the
        handler to block the drag from starting at all. Useful for per-item
        or per-condition gating (e.g. read-only items, locked model state)
        where letting the user begin a drag and then rejecting at drop time
        would feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target blocking.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart(fn: (event: BasicCellGrid$DragStartEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "BasicCellGrid".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` synchronously inside the
        handler to block the drag from starting at all. Useful for per-item
        or per-condition gating (e.g. read-only items, locked model state)
        where letting the user begin a drag and then rejecting at drop time
        would feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target blocking.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicCellGrid$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragStart" event of this "BasicCellGrid".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` synchronously inside the
        handler to block the drag from starting at all. Useful for per-item
        or per-condition gating (e.g. read-only items, locked model state)
        where letting the user begin a drag and then rejecting at drop time
        would feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target blocking.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragStart(fn: (event: BasicCellGrid$DragStartEvent) => void, listener?: object): this;

        /**
         * Fires event "dragStart" to attached listeners.
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` synchronously inside the
        handler to block the drag from starting at all. Useful for per-item
        or per-condition gating (e.g. read-only items, locked model state)
        where letting the user begin a drag and then rejecting at drop time
        would feel late.
        
        Not fired for items whose `movable` property is `false`. Prefer that
        bindable property for per-item gating over filtering in this handler;
        its drop-side counterpart `displaceable` covers swap-target blocking.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item being picked up.
         * @param [mParameters.sourceColumn] Source 1-based column at the start of the drag.
         * @param [mParameters.sourceRow] Source 1-based row at the start of the drag.
         * @param [mParameters.browserEvent] The native event that originated this action. `DragEvent` for
        mouse drag-start, `KeyboardEvent` for keyboard pickup (Space).
        Consumers narrowing on type should use `instanceof`.
         *
         * @returns Whether or not to prevent the default action
         */
        fireDragStart(parameters?: BasicCellGrid$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "BasicCellGrid".
         *
         * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd(fn: (event: BasicCellGrid$DragEndEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "BasicCellGrid".
         *
         * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicCellGrid$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragEnd" event of this "BasicCellGrid".
         *
         * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragEnd(fn: (event: BasicCellGrid$DragEndEvent) => void, listener?: object): this;

        /**
         * Fires event "dragEnd" to attached listeners.
         *
         * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item that was being dragged.
         * @param [mParameters.browserEvent] The native event that ended the drag. `DragEvent` for mouse,
        `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
        `undefined` for implicit-cancel paths (focusout, dimension
        setters).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDragEnd(parameters?: BasicCellGrid$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "BasicCellGrid".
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
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested(fn: (event: BasicCellGrid$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "BasicCellGrid".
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
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicCellGrid$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dropRequested" event of this "BasicCellGrid".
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
        detachDropRequested(fn: (event: BasicCellGrid$DropRequestedEvent) => void, listener?: object): this;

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
         * @param [mParameters.draggedItem] The item being dragged.
         * @param [mParameters.targetColumn] Target 1-based column.
         * @param [mParameters.targetRow] Target 1-based row.
         * @param [mParameters.occupyingItems] Items currently occupying the target footprint.
         * @param [mParameters.action] Resolved drop action (`"Move"`, `"Swap"`, or `"Blocked"`).
         * @param [mParameters.swapColumn] Resolved 1-based destination column for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         * @param [mParameters.swapRow] Resolved 1-based destination row for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         * @param [mParameters.browserEvent] The native event that originated this action. `DragEvent` for
        mouse drop, `KeyboardEvent` for keyboard drop (Space).
         *
         * @returns Whether or not to prevent the default action
         */
        fireDropRequested(parameters?: BasicCellGrid$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Attaches event handler "fn" to the "drop" event of this "BasicCellGrid".
         *
         * Fired after a drop operation has been evaluated and committed (or
        rejected). The `result` payload reports `success: true` for committed
        `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
        actions and consumer `dropRequested.preventDefault()` denials. When
        `autoUpdate` is `false`, `result.success` is still `true` for allowed
        drops while the consumer is responsible for writing the new positions.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop(fn: (event: BasicCellGrid$DropEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "drop" event of this "BasicCellGrid".
         *
         * Fired after a drop operation has been evaluated and committed (or
        rejected). The `result` payload reports `success: true` for committed
        `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
        actions and consumer `dropRequested.preventDefault()` denials. When
        `autoUpdate` is `false`, `result.success` is still `true` for allowed
        drops while the consumer is responsible for writing the new positions.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicCellGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicCellGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicCellGrid$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "drop" event of this "BasicCellGrid".
         *
         * Fired after a drop operation has been evaluated and committed (or
        rejected). The `result` payload reports `success: true` for committed
        `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
        actions and consumer `dropRequested.preventDefault()` denials. When
        `autoUpdate` is `false`, `result.success` is still `true` for allowed
        drops while the consumer is responsible for writing the new positions.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDrop(fn: (event: BasicCellGrid$DropEvent) => void, listener?: object): this;

        /**
         * Fires event "drop" to attached listeners.
         *
         * Fired after a drop operation has been evaluated and committed (or
        rejected). The `result` payload reports `success: true` for committed
        `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
        actions and consumer `dropRequested.preventDefault()` denials. When
        `autoUpdate` is `false`, `result.success` is still `true` for allowed
        drops while the consumer is responsible for writing the new positions.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item that was dragged.
         * @param [mParameters.sourceColumn] Original 1-based column before the drop.
         * @param [mParameters.sourceRow] Original 1-based row before the drop.
         * @param [mParameters.targetColumn] Target 1-based column.
         * @param [mParameters.targetRow] Target 1-based row.
         * @param [mParameters.occupyingItems] Items that occupied the target footprint.
         * @param [mParameters.action] Resolved drop action (`"Move"`, `"Swap"`, or `"Blocked"`).
         * @param [mParameters.swapColumn] Resolved 1-based destination column for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         * @param [mParameters.swapRow] Resolved 1-based destination row for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         * @param [mParameters.result] Outcome of the drop (`{ success, reason }`).
         * @param [mParameters.browserEvent] The native event that originated this action. `DragEvent` for
        mouse drop, `KeyboardEvent` for keyboard drop (Space).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDrop(parameters?: BasicCellGrid$DropEventParameters): this;
    }

    /**
     * Interface describing the parameters of BasicCellGrid's 'press' event.
     * Fired when a grid cell is clicked, tapped, or activated from the
    keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
    When activated on an item, `column` and `row` report the item's
    logical anchor (`item.getColumn()` / `item.getRow()`), matching
    `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
    omitted (the parameter is `undefined`) and `column` / `row` are
    the pixel-mapped logical coordinates of the clicked cell.
     */
    export interface BasicCellGrid$PressEventParameters {

        /**
         * 1-based logical column. Equals `item.getColumn()` when an item was hit.
         */
        column?: number;

        /**
         * 1-based logical row. Equals `item.getRow()` when an item was hit.
         */
        row?: number;

        /**
         * The BasicCellGridItem at this position, or `undefined` for empty-cell hits.
         */
        item?: BasicCellGridItem;

        /**
         * The native browser event (`MouseEvent | TouchEvent | PointerEvent | KeyboardEvent`).
        Consumers narrowing on type should use `instanceof`.
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of BasicCellGrid's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` synchronously inside the
    handler to block the drag from starting at all. Useful for per-item
    or per-condition gating (e.g. read-only items, locked model state)
    where letting the user begin a drag and then rejecting at drop time
    would feel late.
    
    Not fired for items whose `movable` property is `false`. Prefer that
    bindable property for per-item gating over filtering in this handler;
    its drop-side counterpart `displaceable` covers swap-target blocking.
     */
    export interface BasicCellGrid$DragStartEventParameters {

        /**
         * The item being picked up.
         */
        draggedItem?: BasicCellGridItem;

        /**
         * Source 1-based column at the start of the drag.
         */
        sourceColumn?: number;

        /**
         * Source 1-based row at the start of the drag.
         */
        sourceRow?: number;

        /**
         * The native event that originated this action. `DragEvent` for
        mouse drag-start, `KeyboardEvent` for keyboard pickup (Space).
        Consumers narrowing on type should use `instanceof`.
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of BasicCellGrid's 'dragEnd' event.
     * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
     */
    export interface BasicCellGrid$DragEndEventParameters {

        /**
         * The item that was being dragged.
         */
        draggedItem?: BasicCellGridItem;

        /**
         * The native event that ended the drag. `DragEvent` for mouse,
        `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
        `undefined` for implicit-cancel paths (focusout, dimension
        setters).
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of BasicCellGrid's 'dropRequested' event.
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
    export interface BasicCellGrid$DropRequestedEventParameters {

        /**
         * The item being dragged.
         */
        draggedItem?: BasicCellGridItem;

        /**
         * Target 1-based column.
         */
        targetColumn?: number;

        /**
         * Target 1-based row.
         */
        targetRow?: number;

        /**
         * Items currently occupying the target footprint.
         */
        occupyingItems?: BasicCellGridItem[];

        /**
         * Resolved drop action (`"Move"`, `"Swap"`, or `"Blocked"`).
         */
        action?: DropAction;

        /**
         * Resolved 1-based destination column for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         */
        swapColumn?: number;

        /**
         * Resolved 1-based destination row for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         */
        swapRow?: number;

        /**
         * The native event that originated this action. `DragEvent` for
        mouse drop, `KeyboardEvent` for keyboard drop (Space).
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of BasicCellGrid's 'drop' event.
     * Fired after a drop operation has been evaluated and committed (or
    rejected). The `result` payload reports `success: true` for committed
    `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
    actions and consumer `dropRequested.preventDefault()` denials. When
    `autoUpdate` is `false`, `result.success` is still `true` for allowed
    drops while the consumer is responsible for writing the new positions.
     */
    export interface BasicCellGrid$DropEventParameters {

        /**
         * The item that was dragged.
         */
        draggedItem?: BasicCellGridItem;

        /**
         * Original 1-based column before the drop.
         */
        sourceColumn?: number;

        /**
         * Original 1-based row before the drop.
         */
        sourceRow?: number;

        /**
         * Target 1-based column.
         */
        targetColumn?: number;

        /**
         * Target 1-based row.
         */
        targetRow?: number;

        /**
         * Items that occupied the target footprint.
         */
        occupyingItems?: BasicCellGridItem[];

        /**
         * Resolved drop action (`"Move"`, `"Swap"`, or `"Blocked"`).
         */
        action?: DropAction;

        /**
         * Resolved 1-based destination column for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         */
        swapColumn?: number;

        /**
         * Resolved 1-based destination row for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise.
         */
        swapRow?: number;

        /**
         * Outcome of the drop (`{ success, reason }`).
         */
        result?: BasicCellGridDragResult;

        /**
         * The native event that originated this action. `DragEvent` for
        mouse drop, `KeyboardEvent` for keyboard drop (Space).
         */
        browserEvent?: object | null;
    }

    /**
     * Type describing the BasicCellGrid's 'press' event.
     * Fired when a grid cell is clicked, tapped, or activated from the
    keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
    When activated on an item, `column` and `row` report the item's
    logical anchor (`item.getColumn()` / `item.getRow()`), matching
    `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
    omitted (the parameter is `undefined`) and `column` / `row` are
    the pixel-mapped logical coordinates of the clicked cell.
     */
    export type BasicCellGrid$PressEvent = Event<BasicCellGrid$PressEventParameters>;

    /**
     * Type describing the BasicCellGrid's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` synchronously inside the
    handler to block the drag from starting at all. Useful for per-item
    or per-condition gating (e.g. read-only items, locked model state)
    where letting the user begin a drag and then rejecting at drop time
    would feel late.
    
    Not fired for items whose `movable` property is `false`. Prefer that
    bindable property for per-item gating over filtering in this handler;
    its drop-side counterpart `displaceable` covers swap-target blocking.
     */
    export type BasicCellGrid$DragStartEvent = Event<BasicCellGrid$DragStartEventParameters>;

    /**
     * Type describing the BasicCellGrid's 'dragEnd' event.
     * Fired when a drag operation ends (drop, Escape cancel, or implicit cancel).
     */
    export type BasicCellGrid$DragEndEvent = Event<BasicCellGrid$DragEndEventParameters>;

    /**
     * Type describing the BasicCellGrid's 'dropRequested' event.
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
    export type BasicCellGrid$DropRequestedEvent = Event<BasicCellGrid$DropRequestedEventParameters>;

    /**
     * Type describing the BasicCellGrid's 'drop' event.
     * Fired after a drop operation has been evaluated and committed (or
    rejected). The `result` payload reports `success: true` for committed
    `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
    actions and consumer `dropRequested.preventDefault()` denials. When
    `autoUpdate` is `false`, `result.success` is still `true` for allowed
    drops while the consumer is responsible for writing the new positions.
     */
    export type BasicCellGrid$DropEvent = Event<BasicCellGrid$DropEventParameters>;
}
