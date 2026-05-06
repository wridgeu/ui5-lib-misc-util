import TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/gridvis/CornerShape";
import { TextAlign } from "sap/ui/core/library";
import { cssgrid } from "sap/ui/layout/library";
import Design from "ui5/misc/util/gridvis/Design";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./Tablar" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $TablarSettings extends $ControlSettings {
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the Tablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional secondary label rendered below the title.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        title?: string | PropertyBindingInfo;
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
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;
        dropSwapEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        showGrid?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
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
        items?: TablarItem[] | TablarItem | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item, `column` and `row` report the item's logical anchor
        (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         */
        press?: (event: Tablar$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        dragStart?: (event: Tablar$DragStartEvent) => void;
        dragEnd?: (event: Tablar$DragEndEvent) => void;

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
        dropRequested?: (event: Tablar$DropRequestedEvent) => void;
        drop?: (event: Tablar$DropEvent) => void;
    }

    export default interface Tablar {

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

        // property: headerTextAlign

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        getHeaderTextAlign(): TextAlign;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        setHeaderTextAlign(headerTextAlign: TextAlign): this;

        // property: rows
        getRows(): number;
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

        // aggregation: header

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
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
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
        the Tablar in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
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
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item, `column` and `row` report the item's logical anchor
        (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         */
        attachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item, `column` and `row` report the item's logical anchor
        (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item, `column` and `row` report the item's logical anchor
        (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
         */
        detachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item, `column` and `row` report the item's logical anchor
        (`item.getColumn()` / `item.getRow()`), matching
        `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
        omitted (the parameter is `undefined`) and `column` / `row` are
        the pixel-mapped logical coordinates of the clicked cell.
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
        property (bindable on `TablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        attachDragStart(fn: (event: Tablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        detachDragStart(fn: (event: Tablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        fireDragStart(parameters?: Tablar$DragStartEventParameters): boolean;

        // event: dragEnd
        attachDragEnd(fn: (event: Tablar$DragEndEvent) => void, listener?: object): this;
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;
        detachDragEnd(fn: (event: Tablar$DragEndEvent) => void, listener?: object): this;
        fireDragEnd(parameters?: Tablar$DragEndEventParameters): this;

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
        attachDropRequested(fn: (event: Tablar$DropRequestedEvent) => void, listener?: object): this;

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
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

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
        detachDropRequested(fn: (event: Tablar$DropRequestedEvent) => void, listener?: object): this;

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
        fireDropRequested(parameters?: Tablar$DropRequestedEventParameters): boolean;

        // event: drop
        attachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DropEvent, data: CustomDataType) => void, listener?: object): this;
        detachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;
        fireDrop(parameters?: Tablar$DropEventParameters): this;
    }

    /**
     * Interface describing the parameters of Tablar's 'press' event.
     * Fired when a grid cell is clicked or tapped. When the click lands
    on an item, `column` and `row` report the item's logical anchor
    (`item.getColumn()` / `item.getRow()`), matching
    `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
    omitted (the parameter is `undefined`) and `column` / `row` are
    the pixel-mapped logical coordinates of the clicked cell.
     */
    export interface Tablar$PressEventParameters {

        /**
         * 1-based logical column. Equals `item.getColumn()` when an item was hit.
         */
        column?: number;

        /**
         * 1-based logical row. Equals `item.getRow()` when an item was hit.
         */
        row?: number;

        /**
         * The TablarItem at this position, or `undefined` for empty-cell hits.
         */
        item?: TablarItem;

        /**
         * The native browser event.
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
    property (bindable on `TablarItem`) for per-item lock semantics
    rather than filtering in this handler; `locked` also covers swap-target
    blocking.
     */
    export interface Tablar$DragStartEventParameters {
        draggedItem?: TablarItem;
        sourceColumn?: number;
        sourceRow?: number;

        /**
         * The native event that originated this action. `DragEvent` for
        mouse drag-start, `KeyboardEvent` for keyboard pickup (Space),
        `undefined` for implicit-cancel paths (focusout, dimension
        setters). Consumers narrowing on type should use `instanceof`.
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'dragEnd' event.
     */
    export interface Tablar$DragEndEventParameters {
        draggedItem?: TablarItem;

        /**
         * The native event that ended the drag. `DragEvent` for mouse,
        `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
        `undefined` for implicit-cancel paths (focusout, dimension
        setters).
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'dropRequested' event.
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
    export interface Tablar$DropRequestedEventParameters {
        draggedItem?: TablarItem;
        targetColumn?: number;
        targetRow?: number;
        occupyingItems?: TablarItem[];
        action?: string;

        /**
         * The native event that originated this action. `DragEvent` for
        mouse drop, `KeyboardEvent` for keyboard drop (Space).
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'drop' event.
     */
    export interface Tablar$DropEventParameters {
        draggedItem?: TablarItem;
        sourceColumn?: number;
        sourceRow?: number;
        targetColumn?: number;
        targetRow?: number;
        occupyingItems?: TablarItem[];
        result?: object;

        /**
         * The native event that originated this action. `DragEvent` for
        mouse drop, `KeyboardEvent` for keyboard drop (Space).
         */
        browserEvent?: object;
    }

    /**
     * Type describing the Tablar's 'press' event.
     * Fired when a grid cell is clicked or tapped. When the click lands
    on an item, `column` and `row` report the item's logical anchor
    (`item.getColumn()` / `item.getRow()`), matching
    `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
    omitted (the parameter is `undefined`) and `column` / `row` are
    the pixel-mapped logical coordinates of the clicked cell.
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
    property (bindable on `TablarItem`) for per-item lock semantics
    rather than filtering in this handler; `locked` also covers swap-target
    blocking.
     */
    export type Tablar$DragStartEvent = Event<Tablar$DragStartEventParameters>;

    /**
     * Type describing the Tablar's 'dragEnd' event.
     */
    export type Tablar$DragEndEvent = Event<Tablar$DragEndEventParameters>;

    /**
     * Type describing the Tablar's 'dropRequested' event.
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
    export type Tablar$DropRequestedEvent = Event<Tablar$DropRequestedEventParameters>;

    /**
     * Type describing the Tablar's 'drop' event.
     */
    export type Tablar$DropEvent = Event<Tablar$DropEventParameters>;
}
