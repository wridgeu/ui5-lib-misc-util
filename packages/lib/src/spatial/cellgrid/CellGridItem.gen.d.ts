import Rotation from "ui5/misc/util/spatial/cellgrid/Rotation";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./CellGridItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $CellGridItemSettings extends $ElementSettings {

        /**
         * Domain key identifying this item within its grid. One value,
        several jobs:
        
        - Selection matching: matched against `CellGrid.selectedKey` for
          in-place highlight styling.
        - Nesting anchor: other items' `parentKey`
          names it, and drop events report it as `targetParentKey` /
          `sourceParentKey` for this item's inner frame.
        - Label fallback: screen-reader announcements use
          `title || key`, the swap destination indicator
          `indicatorLabel || key || title`.
        - DOM hook: rendered as `data-cellgrid-key`.
        - Diagnostics: console warnings name the item by key.
        
        A container must carry a non-empty key that is unique within
        its grid, or children cannot name it. Duplicates are
        logged and the first item wins.
         */
        key?: string | PropertyBindingInfo;

        /**
         * 1-based column position in the item's coordinate frame (the root grid,
        or the parent container's `innerColumns` x `innerRows` frame when
        `parentKey` resolves to a container). Clamped visually at render time
        with a `sap/base/Log` warning if placed past explicit tracks.
         */
        column?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * 1-based row position in the item's coordinate frame (the root grid,
        or the parent container's `innerColumns` x `innerRows` frame when
        `parentKey` resolves to a container). Clamped visually at render time
        with a `sap/base/Log` warning if placed past explicit tracks.
         */
        row?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns this item spans in its frame (root grid or container
        `innerColumns` x `innerRows` via `parentKey`). Swaps with `rowSpan`
        when `rotation` is `90` or `270`, and is clamped visually at render
        time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this item spans in its frame (root grid or container
        `innerColumns` x `innerRows` via `parentKey`). Swaps with `columnSpan`
        when `rotation` is `90` or `270`, and is clamped visually at render
        time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        rowSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Display title rendered in the cell. On atomic items, overridden when
        the `content` aggregation is non-empty; on container items
        (`innerColumns > 1 || innerRows > 1`), always rendered in the container
        header (`content` is ignored on containers).
         */
        title?: string | PropertyBindingInfo;

        /**
         * Display subtitle rendered below the title. On atomic items, overridden
        when the `content` aggregation is non-empty; on container items
        (`innerColumns > 1 || innerRows > 1`), always rendered in the container
        header (`content` is ignored on containers).
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string written as the CSS class suffix
        `ui5MiscUtilCellGridCell--{state}` on the cell. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state?: string | PropertyBindingInfo;

        /**
         * Label shown in the swap destination indicator when this item is
        displaced during a drag-and-drop swap. Only relevant when
        `showSwapDestination` is enabled on the parent `CellGrid`.
        
        Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         */
        indicatorLabel?: string | PropertyBindingInfo;

        /**
         * Item rotation in degrees (`0`, `90`, `180`, `270`). Swaps
        `columnSpan` / `rowSpan` at `90` / `270`. Interactive rotation is
        keyboard-only (`R` on a focused item; not available during an HTML5
        mouse drag), requires `rotateEnabled` on the parent `CellGrid` and
        `rotatable` on this item, and fires `rotateRequested` followed by
        `rotate` on the parent `CellGrid` (which auto-updates this property
        when `autoUpdate` is `true`).
         */
        rotation?: Rotation | PropertyBindingInfo | `{${string}}`;

        /**
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
        up by mouse, keyboard, or two-tap move (`tapMoveEnabled`) and
        `dragStart` never fires for it. It can
        still be displaced by another item's drop unless `displaceable` is
        `false` too, and it can still be resized unless `resizable` is
        `false`. `R` still rotates it, but only in place: `NearestFit` does
        not shift it. The `press` event still fires.
        
        The rendered cell carries `ui5MiscUtilCellGridCell--immovable`,
        styled by default with dimmed opacity, `default` cursor, and a lock
        marker (tunable via `--ui5MiscUtilCellGridCell-immovableOpacity`,
        `-immovableCursor`, and `-immovableMarker`).
        
        Positional only. On a container it does not freeze membership: its
        children can still be dragged out. Default `true`. Bindable.
         */
        movable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Drop side of drag-and-drop. When `false`, another item's drop can
        never move this one: it is not a swap target, not pushed aside by a
        multi-item swap cascade, and not traded in a cross-frame exchange. A
        drop that would need to move it resolves to `"Blocked"`. The item
        can still be picked up itself unless `movable` is `false` too.
        
        The rendered cell carries `ui5MiscUtilCellGridCell--nonDisplaceable`,
        styled by default with a pin marker (tunable via
        `--ui5MiscUtilCellGridCell-nonDisplaceableMarker`).
        
        Positional only. On a container it does not freeze membership: a
        non-displaceable container still admits `"Nest"` drops. Seal a
        container's contents by vetoing the parent CellGrid's
        `dropRequested` event instead. Default `true`. Bindable.
         */
        displaceable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Per-item opt-out for user-driven resize. When `false`, this cell shows
        no corner grip and the keyboard resize toggle does nothing for it,
        regardless of the parent `CellGrid`'s `resizeEnabled`.
        
        Independent of `movable`: an item that cannot be
        picked up can still be resized. Has no effect when the parent's
        `resizeEnabled` is `false`. Default `true`. Bindable.
         */
        resizable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Per-item opt-out for user-driven rotation (`R` key). When `false`,
        pressing `R` on this cell (standalone or during keyboard drag) does
        nothing and `aria-keyshortcuts="r"` is omitted, regardless of the
        parent `CellGrid`'s `rotateEnabled`.
        
        Independent of `movable`: an item that cannot be picked up can still
        be rotated in place unless `rotatable` is `false`. Has no effect when
        the parent's `rotateEnabled` is `false`. Default `true`. Bindable.
         */
        rotatable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Inner-grid column count for items that contain other items.
        Default `1`. When `innerColumns === 1 && innerRows === 1` the
        item is "atomic": it has no inner grid, rejects `"Nest"` drops, and
        renders only its own `title` / `subtitle` / `content`. When
        either is greater than `1` the item is a "container": it
        renders its own CSS Grid inside its outer footprint with
        `innerColumns` x `innerRows` cells, and accepts children whose
        `parentKey` names its `key`. Children's `column` /
        `row` / `columnSpan` / `rowSpan` are interpreted in the
        container's inner coordinate space.
        
        The container's outer footprint is governed by `columnSpan` /
        `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
        subdivide that footprint, they do not enlarge it.
        
        Setting either value while the item already has nested
        children whose coordinates fall outside the new inner frame is
        undefined-behaviour for the consumer to resolve (the renderer
        clamps; no automatic re-layout).
        
        Bindable.
         */
        innerColumns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Inner-grid row count. See `innerColumns` for the full container
        semantics. Default `1`. Bindable.
         */
        innerRows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * `key` of the container item that holds this
        one. Empty (the default) places the item in the root frame,
        and so does a key that names no sibling or that names the
        owning grid itself. A key resolving to this item or to one
        of its own descendants is logged and treated as root.
        
        This and `key` are plain identifiers scoped
        to the owning grid. Literal values written in a view are a
        first-class use: nesting needs no service, no foreign key
        and no model at all.
        
        The property is also bindable, which is what lets nesting
        come from data. A self-referential parent column on a flat
        collection binds straight onto it, so an aggregation-bound
        `items` binding produces real nesting. Against a service
        whose rows always carry a parent id, root-level rows name
        the grid's frame rather than a sibling, which is why an
        unmatched key is root and not an error.
         */
        parentKey?: string | PropertyBindingInfo;

        /**
         * Whether this item takes part in the grid at all. An
        invisible item is not rendered, is not an occupant for
        collision resolution, is not a drop target, and is not
        reachable by keyboard navigation. An invisible container
        takes its inner frame and its children with it.
        
        Expresses an existence condition that position alone cannot:
        `ManagedObject#validateProperty` maps a bound `null` to the
        property default, so an unplaced item binds to column 1,
        row 1 along with every other unplaced item. Bind
        `visible="{= ${somePosition} !== null }"` to keep those off
        the grid instead. Default `true`. Bindable.
         */
        visible?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         */
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface CellGridItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Domain key identifying this item within its grid. One value,
        several jobs:
        
        - Selection matching: matched against `CellGrid.selectedKey` for
          in-place highlight styling.
        - Nesting anchor: other items' `parentKey`
          names it, and drop events report it as `targetParentKey` /
          `sourceParentKey` for this item's inner frame.
        - Label fallback: screen-reader announcements use
          `title || key`, the swap destination indicator
          `indicatorLabel || key || title`.
        - DOM hook: rendered as `data-cellgrid-key`.
        - Diagnostics: console warnings name the item by key.
        
        A container must carry a non-empty key that is unique within
        its grid, or children cannot name it. Duplicates are
        logged and the first item wins.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Domain key identifying this item within its grid. One value,
        several jobs:
        
        - Selection matching: matched against `CellGrid.selectedKey` for
          in-place highlight styling.
        - Nesting anchor: other items' `parentKey`
          names it, and drop events report it as `targetParentKey` /
          `sourceParentKey` for this item's inner frame.
        - Label fallback: screen-reader announcements use
          `title || key`, the swap destination indicator
          `indicatorLabel || key || title`.
        - DOM hook: rendered as `data-cellgrid-key`.
        - Diagnostics: console warnings name the item by key.
        
        A container must carry a non-empty key that is unique within
        its grid, or children cannot name it. Duplicates are
        logged and the first item wins.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: column

        /**
         * Gets current value of property "column".
         *
         * 1-based column position in the item's coordinate frame (the root grid,
        or the parent container's `innerColumns` x `innerRows` frame when
        `parentKey` resolves to a container). Clamped visually at render time
        with a `sap/base/Log` warning if placed past explicit tracks.
         *
         * Default value is: 1
         * @returns Value of property "column"
         */
        getColumn(): number;

        /**
         * Sets a new value for property "column".
         *
         * 1-based column position in the item's coordinate frame (the root grid,
        or the parent container's `innerColumns` x `innerRows` frame when
        `parentKey` resolves to a container). Clamped visually at render time
        with a `sap/base/Log` warning if placed past explicit tracks.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [column=1] New value for property "column"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumn(column: number): this;

        // property: row

        /**
         * Gets current value of property "row".
         *
         * 1-based row position in the item's coordinate frame (the root grid,
        or the parent container's `innerColumns` x `innerRows` frame when
        `parentKey` resolves to a container). Clamped visually at render time
        with a `sap/base/Log` warning if placed past explicit tracks.
         *
         * Default value is: 1
         * @returns Value of property "row"
         */
        getRow(): number;

        /**
         * Sets a new value for property "row".
         *
         * 1-based row position in the item's coordinate frame (the root grid,
        or the parent container's `innerColumns` x `innerRows` frame when
        `parentKey` resolves to a container). Clamped visually at render time
        with a `sap/base/Log` warning if placed past explicit tracks.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [row=1] New value for property "row"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRow(row: number): this;

        // property: columnSpan

        /**
         * Gets current value of property "columnSpan".
         *
         * Number of columns this item spans in its frame (root grid or container
        `innerColumns` x `innerRows` via `parentKey`). Swaps with `rowSpan`
        when `rotation` is `90` or `270`, and is clamped visually at render
        time with a `sap/base/Log` warning if it extends past explicit tracks.
         *
         * Default value is: 1
         * @returns Value of property "columnSpan"
         */
        getColumnSpan(): number;

        /**
         * Sets a new value for property "columnSpan".
         *
         * Number of columns this item spans in its frame (root grid or container
        `innerColumns` x `innerRows` via `parentKey`). Swaps with `rowSpan`
        when `rotation` is `90` or `270`, and is clamped visually at render
        time with a `sap/base/Log` warning if it extends past explicit tracks.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [columnSpan=1] New value for property "columnSpan"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumnSpan(columnSpan: number): this;

        // property: rowSpan

        /**
         * Gets current value of property "rowSpan".
         *
         * Number of rows this item spans in its frame (root grid or container
        `innerColumns` x `innerRows` via `parentKey`). Swaps with `columnSpan`
        when `rotation` is `90` or `270`, and is clamped visually at render
        time with a `sap/base/Log` warning if it extends past explicit tracks.
         *
         * Default value is: 1
         * @returns Value of property "rowSpan"
         */
        getRowSpan(): number;

        /**
         * Sets a new value for property "rowSpan".
         *
         * Number of rows this item spans in its frame (root grid or container
        `innerColumns` x `innerRows` via `parentKey`). Swaps with `columnSpan`
        when `rotation` is `90` or `270`, and is clamped visually at render
        time with a `sap/base/Log` warning if it extends past explicit tracks.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [rowSpan=1] New value for property "rowSpan"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRowSpan(rowSpan: number): this;

        // property: title

        /**
         * Gets current value of property "title".
         *
         * Display title rendered in the cell. On atomic items, overridden when
        the `content` aggregation is non-empty; on container items
        (`innerColumns > 1 || innerRows > 1`), always rendered in the container
        header (`content` is ignored on containers).
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Display title rendered in the cell. On atomic items, overridden when
        the `content` aggregation is non-empty; on container items
        (`innerColumns > 1 || innerRows > 1`), always rendered in the container
        header (`content` is ignored on containers).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [title=""] New value for property "title"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Gets current value of property "subtitle".
         *
         * Display subtitle rendered below the title. On atomic items, overridden
        when the `content` aggregation is non-empty; on container items
        (`innerColumns > 1 || innerRows > 1`), always rendered in the container
        header (`content` is ignored on containers).
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Display subtitle rendered below the title. On atomic items, overridden
        when the `content` aggregation is non-empty; on container items
        (`innerColumns > 1 || innerRows > 1`), always rendered in the container
        header (`content` is ignored on containers).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [subtitle=""] New value for property "subtitle"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * Gets current value of property "state".
         *
         * State string written as the CSS class suffix
        `ui5MiscUtilCellGridCell--{state}` on the cell. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         *
         * Default value is: ""
         * @returns Value of property "state"
         */
        getState(): string;

        /**
         * Sets a new value for property "state".
         *
         * State string written as the CSS class suffix
        `ui5MiscUtilCellGridCell--{state}` on the cell. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

        // property: indicatorLabel

        /**
         * Gets current value of property "indicatorLabel".
         *
         * Label shown in the swap destination indicator when this item is
        displaced during a drag-and-drop swap. Only relevant when
        `showSwapDestination` is enabled on the parent `CellGrid`.
        
        Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         *
         * Default value is: ""
         * @returns Value of property "indicatorLabel"
         */
        getIndicatorLabel(): string;

        /**
         * Sets a new value for property "indicatorLabel".
         *
         * Label shown in the swap destination indicator when this item is
        displaced during a drag-and-drop swap. Only relevant when
        `showSwapDestination` is enabled on the parent `CellGrid`.
        
        Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [indicatorLabel=""] New value for property "indicatorLabel"
         * @returns Reference to "this" in order to allow method chaining
         */
        setIndicatorLabel(indicatorLabel: string): this;

        // property: rotation

        /**
         * Gets current value of property "rotation".
         *
         * Item rotation in degrees (`0`, `90`, `180`, `270`). Swaps
        `columnSpan` / `rowSpan` at `90` / `270`. Interactive rotation is
        keyboard-only (`R` on a focused item; not available during an HTML5
        mouse drag), requires `rotateEnabled` on the parent `CellGrid` and
        `rotatable` on this item, and fires `rotateRequested` followed by
        `rotate` on the parent `CellGrid` (which auto-updates this property
        when `autoUpdate` is `true`).
         *
         * Default value is: 0
         * @returns Value of property "rotation"
         */
        getRotation(): Rotation;

        /**
         * Sets a new value for property "rotation".
         *
         * Item rotation in degrees (`0`, `90`, `180`, `270`). Swaps
        `columnSpan` / `rowSpan` at `90` / `270`. Interactive rotation is
        keyboard-only (`R` on a focused item; not available during an HTML5
        mouse drag), requires `rotateEnabled` on the parent `CellGrid` and
        `rotatable` on this item, and fires `rotateRequested` followed by
        `rotate` on the parent `CellGrid` (which auto-updates this property
        when `autoUpdate` is `true`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [rotation=0] New value for property "rotation"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRotation(rotation: Rotation): this;

        // property: movable

        /**
         * Gets current value of property "movable".
         *
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
        up by mouse, keyboard, or two-tap move (`tapMoveEnabled`) and
        `dragStart` never fires for it. It can
        still be displaced by another item's drop unless `displaceable` is
        `false` too, and it can still be resized unless `resizable` is
        `false`. `R` still rotates it, but only in place: `NearestFit` does
        not shift it. The `press` event still fires.
        
        The rendered cell carries `ui5MiscUtilCellGridCell--immovable`,
        styled by default with dimmed opacity, `default` cursor, and a lock
        marker (tunable via `--ui5MiscUtilCellGridCell-immovableOpacity`,
        `-immovableCursor`, and `-immovableMarker`).
        
        Positional only. On a container it does not freeze membership: its
        children can still be dragged out. Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "movable"
         */
        getMovable(): boolean;

        /**
         * Sets a new value for property "movable".
         *
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
        up by mouse, keyboard, or two-tap move (`tapMoveEnabled`) and
        `dragStart` never fires for it. It can
        still be displaced by another item's drop unless `displaceable` is
        `false` too, and it can still be resized unless `resizable` is
        `false`. `R` still rotates it, but only in place: `NearestFit` does
        not shift it. The `press` event still fires.
        
        The rendered cell carries `ui5MiscUtilCellGridCell--immovable`,
        styled by default with dimmed opacity, `default` cursor, and a lock
        marker (tunable via `--ui5MiscUtilCellGridCell-immovableOpacity`,
        `-immovableCursor`, and `-immovableMarker`).
        
        Positional only. On a container it does not freeze membership: its
        children can still be dragged out. Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [movable=true] New value for property "movable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMovable(movable: boolean): this;

        // property: displaceable

        /**
         * Gets current value of property "displaceable".
         *
         * Drop side of drag-and-drop. When `false`, another item's drop can
        never move this one: it is not a swap target, not pushed aside by a
        multi-item swap cascade, and not traded in a cross-frame exchange. A
        drop that would need to move it resolves to `"Blocked"`. The item
        can still be picked up itself unless `movable` is `false` too.
        
        The rendered cell carries `ui5MiscUtilCellGridCell--nonDisplaceable`,
        styled by default with a pin marker (tunable via
        `--ui5MiscUtilCellGridCell-nonDisplaceableMarker`).
        
        Positional only. On a container it does not freeze membership: a
        non-displaceable container still admits `"Nest"` drops. Seal a
        container's contents by vetoing the parent CellGrid's
        `dropRequested` event instead. Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "displaceable"
         */
        getDisplaceable(): boolean;

        /**
         * Sets a new value for property "displaceable".
         *
         * Drop side of drag-and-drop. When `false`, another item's drop can
        never move this one: it is not a swap target, not pushed aside by a
        multi-item swap cascade, and not traded in a cross-frame exchange. A
        drop that would need to move it resolves to `"Blocked"`. The item
        can still be picked up itself unless `movable` is `false` too.
        
        The rendered cell carries `ui5MiscUtilCellGridCell--nonDisplaceable`,
        styled by default with a pin marker (tunable via
        `--ui5MiscUtilCellGridCell-nonDisplaceableMarker`).
        
        Positional only. On a container it does not freeze membership: a
        non-displaceable container still admits `"Nest"` drops. Seal a
        container's contents by vetoing the parent CellGrid's
        `dropRequested` event instead. Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [displaceable=true] New value for property "displaceable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDisplaceable(displaceable: boolean): this;

        // property: resizable

        /**
         * Gets current value of property "resizable".
         *
         * Per-item opt-out for user-driven resize. When `false`, this cell shows
        no corner grip and the keyboard resize toggle does nothing for it,
        regardless of the parent `CellGrid`'s `resizeEnabled`.
        
        Independent of `movable`: an item that cannot be
        picked up can still be resized. Has no effect when the parent's
        `resizeEnabled` is `false`. Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "resizable"
         */
        getResizable(): boolean;

        /**
         * Sets a new value for property "resizable".
         *
         * Per-item opt-out for user-driven resize. When `false`, this cell shows
        no corner grip and the keyboard resize toggle does nothing for it,
        regardless of the parent `CellGrid`'s `resizeEnabled`.
        
        Independent of `movable`: an item that cannot be
        picked up can still be resized. Has no effect when the parent's
        `resizeEnabled` is `false`. Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [resizable=true] New value for property "resizable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setResizable(resizable: boolean): this;

        // property: rotatable

        /**
         * Gets current value of property "rotatable".
         *
         * Per-item opt-out for user-driven rotation (`R` key). When `false`,
        pressing `R` on this cell (standalone or during keyboard drag) does
        nothing and `aria-keyshortcuts="r"` is omitted, regardless of the
        parent `CellGrid`'s `rotateEnabled`.
        
        Independent of `movable`: an item that cannot be picked up can still
        be rotated in place unless `rotatable` is `false`. Has no effect when
        the parent's `rotateEnabled` is `false`. Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "rotatable"
         */
        getRotatable(): boolean;

        /**
         * Sets a new value for property "rotatable".
         *
         * Per-item opt-out for user-driven rotation (`R` key). When `false`,
        pressing `R` on this cell (standalone or during keyboard drag) does
        nothing and `aria-keyshortcuts="r"` is omitted, regardless of the
        parent `CellGrid`'s `rotateEnabled`.
        
        Independent of `movable`: an item that cannot be picked up can still
        be rotated in place unless `rotatable` is `false`. Has no effect when
        the parent's `rotateEnabled` is `false`. Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [rotatable=true] New value for property "rotatable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRotatable(rotatable: boolean): this;

        // property: innerColumns

        /**
         * Gets current value of property "innerColumns".
         *
         * Inner-grid column count for items that contain other items.
        Default `1`. When `innerColumns === 1 && innerRows === 1` the
        item is "atomic": it has no inner grid, rejects `"Nest"` drops, and
        renders only its own `title` / `subtitle` / `content`. When
        either is greater than `1` the item is a "container": it
        renders its own CSS Grid inside its outer footprint with
        `innerColumns` x `innerRows` cells, and accepts children whose
        `parentKey` names its `key`. Children's `column` /
        `row` / `columnSpan` / `rowSpan` are interpreted in the
        container's inner coordinate space.
        
        The container's outer footprint is governed by `columnSpan` /
        `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
        subdivide that footprint, they do not enlarge it.
        
        Setting either value while the item already has nested
        children whose coordinates fall outside the new inner frame is
        undefined-behaviour for the consumer to resolve (the renderer
        clamps; no automatic re-layout).
        
        Bindable.
         *
         * Default value is: 1
         * @returns Value of property "innerColumns"
         */
        getInnerColumns(): number;

        /**
         * Sets a new value for property "innerColumns".
         *
         * Inner-grid column count for items that contain other items.
        Default `1`. When `innerColumns === 1 && innerRows === 1` the
        item is "atomic": it has no inner grid, rejects `"Nest"` drops, and
        renders only its own `title` / `subtitle` / `content`. When
        either is greater than `1` the item is a "container": it
        renders its own CSS Grid inside its outer footprint with
        `innerColumns` x `innerRows` cells, and accepts children whose
        `parentKey` names its `key`. Children's `column` /
        `row` / `columnSpan` / `rowSpan` are interpreted in the
        container's inner coordinate space.
        
        The container's outer footprint is governed by `columnSpan` /
        `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
        subdivide that footprint, they do not enlarge it.
        
        Setting either value while the item already has nested
        children whose coordinates fall outside the new inner frame is
        undefined-behaviour for the consumer to resolve (the renderer
        clamps; no automatic re-layout).
        
        Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [innerColumns=1] New value for property "innerColumns"
         * @returns Reference to "this" in order to allow method chaining
         */
        setInnerColumns(innerColumns: number): this;

        // property: innerRows

        /**
         * Gets current value of property "innerRows".
         *
         * Inner-grid row count. See `innerColumns` for the full container
        semantics. Default `1`. Bindable.
         *
         * Default value is: 1
         * @returns Value of property "innerRows"
         */
        getInnerRows(): number;

        /**
         * Sets a new value for property "innerRows".
         *
         * Inner-grid row count. See `innerColumns` for the full container
        semantics. Default `1`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [innerRows=1] New value for property "innerRows"
         * @returns Reference to "this" in order to allow method chaining
         */
        setInnerRows(innerRows: number): this;

        // property: parentKey

        /**
         * Gets current value of property "parentKey".
         *
         * `key` of the container item that holds this
        one. Empty (the default) places the item in the root frame,
        and so does a key that names no sibling or that names the
        owning grid itself. A key resolving to this item or to one
        of its own descendants is logged and treated as root.
        
        This and `key` are plain identifiers scoped
        to the owning grid. Literal values written in a view are a
        first-class use: nesting needs no service, no foreign key
        and no model at all.
        
        The property is also bindable, which is what lets nesting
        come from data. A self-referential parent column on a flat
        collection binds straight onto it, so an aggregation-bound
        `items` binding produces real nesting. Against a service
        whose rows always carry a parent id, root-level rows name
        the grid's frame rather than a sibling, which is why an
        unmatched key is root and not an error.
         *
         * Default value is: ""
         * @returns Value of property "parentKey"
         */
        getParentKey(): string;

        /**
         * Sets a new value for property "parentKey".
         *
         * `key` of the container item that holds this
        one. Empty (the default) places the item in the root frame,
        and so does a key that names no sibling or that names the
        owning grid itself. A key resolving to this item or to one
        of its own descendants is logged and treated as root.
        
        This and `key` are plain identifiers scoped
        to the owning grid. Literal values written in a view are a
        first-class use: nesting needs no service, no foreign key
        and no model at all.
        
        The property is also bindable, which is what lets nesting
        come from data. A self-referential parent column on a flat
        collection binds straight onto it, so an aggregation-bound
        `items` binding produces real nesting. Against a service
        whose rows always carry a parent id, root-level rows name
        the grid's frame rather than a sibling, which is why an
        unmatched key is root and not an error.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [parentKey=""] New value for property "parentKey"
         * @returns Reference to "this" in order to allow method chaining
         */
        setParentKey(parentKey: string): this;

        // property: visible

        /**
         * Gets current value of property "visible".
         *
         * Whether this item takes part in the grid at all. An
        invisible item is not rendered, is not an occupant for
        collision resolution, is not a drop target, and is not
        reachable by keyboard navigation. An invisible container
        takes its inner frame and its children with it.
        
        Expresses an existence condition that position alone cannot:
        `ManagedObject#validateProperty` maps a bound `null` to the
        property default, so an unplaced item binds to column 1,
        row 1 along with every other unplaced item. Bind
        `visible="{= ${somePosition} !== null }"` to keep those off
        the grid instead. Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "visible"
         */
        getVisible(): boolean;

        /**
         * Sets a new value for property "visible".
         *
         * Whether this item takes part in the grid at all. An
        invisible item is not rendered, is not an occupant for
        collision resolution, is not a drop target, and is not
        reachable by keyboard navigation. An invisible container
        takes its inner frame and its children with it.
        
        Expresses an existence condition that position alone cannot:
        `ManagedObject#validateProperty` maps a bound `null` to the
        property default, so an unplaced item binds to column 1,
        row 1 along with every other unplaced item. Bind
        `visible="{= ${somePosition} !== null }"` to keep those off
        the grid instead. Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [visible=true] New value for property "visible"
         * @returns Reference to "this" in order to allow method chaining
         */
        setVisible(visible: boolean): this;

        // aggregation: content

        /**
         * Gets content of aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         */
        getContent(): Control[];

        /**
         * Adds some content to the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         *
         * @param content The content to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addContent(content: Control): this;

        /**
         * Inserts a content into the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         *
         * @param content The content to insert; if empty, nothing is inserted
         * @param index The "0"-based index the content should be inserted at; for
         *              a negative value of "iIndex", the content is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the content is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertContent(content: Control, index: number): this;

        /**
         * Removes a content from the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         *
         * @param content The content to remove or its index or id
         * @returns The removed content or "null"
         */
        removeContent(content: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "content".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllContent(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "content".
         * and returns its index if found or -1 otherwise.
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         *
         * @param content The content whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfContent(content: Control): number;

        /**
         * Destroys all the content in the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
        
        On container items (`innerColumns > 1 || innerRows > 1`), `content`
        is ignored with a console warning; containers render their header
        (`title` / `subtitle`) and inner grid instead.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyContent(): this;
    }
}
