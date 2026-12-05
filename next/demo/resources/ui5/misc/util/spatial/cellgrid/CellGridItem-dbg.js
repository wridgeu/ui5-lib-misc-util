sap.ui.define(["sap/base/Log", "sap/ui/core/Element"], function (Log, Element) {
  "use strict";

  /**
   * Resolved nesting relations for one `CellGrid`, rebuilt by that
   * control whenever an invalidation says something feeding resolution
   * changed. Cycles and self-references are already broken here, so the
   * upward walk below needs no guard of its own.
   *
   * @internal
   */
  /**
   * The owning grid's index accessor, reached structurally so an item
   * never imports the control that aggregates it.
   */
  /**
   * A grid cell element for the CellGrid control.
   * Does not render its own DOM -- the parent CellGrid's renderer handles all rendering.
   *
   * @namespace ui5.misc.util.spatial.cellgrid
   * @since 0.1.0
   */
  const CellGridItem = Element.extend("ui5.misc.util.spatial.cellgrid.CellGridItem", {
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Domain key identifying this item within its grid. One value,
         * several jobs:
         *
         * - Selection matching: matched against `CellGrid.selectedKey` for
         *   in-place highlight styling.
         * - Nesting anchor: other items' `parentKey`
         *   names it, and drop events report it as `targetParentKey` /
         *   `sourceParentKey` for this item's inner frame.
         * - Label fallback: screen-reader announcements use
         *   `title || key`, the swap destination indicator
         *   `indicatorLabel || key || title`.
         * - DOM hook: rendered as `data-cellgrid-key`.
         * - Diagnostics: console warnings name the item by key.
         *
         * A container must carry a non-empty key that is unique within
         * its grid, or children cannot name it. Duplicates are
         * logged and the first item wins.
         */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * 1-based column position in the item's coordinate frame (the root grid,
         * or the parent container's `innerColumns` x `innerRows` frame when
         * `parentKey` resolves to a container). Clamped visually at render time
         * with a `sap/base/Log` warning if placed past explicit tracks.
         */
        column: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * 1-based row position in the item's coordinate frame (the root grid,
         * or the parent container's `innerColumns` x `innerRows` frame when
         * `parentKey` resolves to a container). Clamped visually at render time
         * with a `sap/base/Log` warning if placed past explicit tracks.
         */
        row: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Number of columns this item spans in its frame (root grid or container
         * `innerColumns` x `innerRows` via `parentKey`). Swaps with `rowSpan`
         * when `rotation` is `90` or `270`, and is clamped visually at render
         * time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        columnSpan: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Number of rows this item spans in its frame (root grid or container
         * `innerColumns` x `innerRows` via `parentKey`). Swaps with `columnSpan`
         * when `rotation` is `90` or `270`, and is clamped visually at render
         * time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        rowSpan: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Display title rendered in the cell. On atomic items, overridden when
         * the `content` aggregation is non-empty; on container items
         * (`innerColumns > 1 || innerRows > 1`), always rendered in the container
         * header (`content` is ignored on containers).
         */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Display subtitle rendered below the title. On atomic items, overridden
         * when the `content` aggregation is non-empty; on container items
         * (`innerColumns > 1 || innerRows > 1`), always rendered in the container
         * header (`content` is ignored on containers).
         */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * State string written as the CSS class suffix
         * `ui5MiscUtilCellGridCell--{state}` on the cell. See
         * [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Label shown in the swap destination indicator when this item is
         * displaced during a drag-and-drop swap. Only relevant when
         * `showSwapDestination` is enabled on the parent `CellGrid`.
         *
         * Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         */
        indicatorLabel: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Item rotation in degrees (`0`, `90`, `180`, `270`). Swaps
         * `columnSpan` / `rowSpan` at `90` / `270`. Interactive rotation is
         * keyboard-only (`R` on a focused item; not available during an HTML5
         * mouse drag), requires `rotateEnabled` on the parent `CellGrid` and
         * `rotatable` on this item, and fires `rotateRequested` followed by
         * `rotate` on the parent `CellGrid` (which auto-updates this property
         * when `autoUpdate` is `true`).
         */
        rotation: {
          type: "ui5.misc.util.spatial.cellgrid.Rotation",
          group: "Appearance",
          defaultValue: 0
        },
        /**
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
         * up by mouse, keyboard, or two-tap move (`tapMoveEnabled`) and
         * `dragStart` never fires for it. It can
         * still be displaced by another item's drop unless `displaceable` is
         * `false` too, and it can still be resized unless `resizable` is
         * `false`. `R` still rotates it, but only in place: `NearestFit` does
         * not shift it. The `press` event still fires.
         *
         * The rendered cell carries `ui5MiscUtilCellGridCell--immovable`,
         * styled by default with dimmed opacity, `default` cursor, and a lock
         * marker (tunable via `--ui5MiscUtilCellGridCell-immovableOpacity`,
         * `-immovableCursor`, and `-immovableMarker`).
         *
         * Positional only. On a container it does not freeze membership: its
         * children can still be dragged out. Default `true`. Bindable.
         */
        movable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Drop side of drag-and-drop. When `false`, another item's drop can
         * never move this one: it is not a swap target, not pushed aside by a
         * multi-item swap cascade, and not traded in a cross-frame exchange. A
         * drop that would need to move it resolves to `"Blocked"`. The item
         * can still be picked up itself unless `movable` is `false` too.
         *
         * The rendered cell carries `ui5MiscUtilCellGridCell--nonDisplaceable`,
         * styled by default with a pin marker (tunable via
         * `--ui5MiscUtilCellGridCell-nonDisplaceableMarker`).
         *
         * Positional only. On a container it does not freeze membership: a
         * non-displaceable container still admits `"Nest"` drops. Seal a
         * container's contents by vetoing the parent CellGrid's
         * `dropRequested` event instead. Default `true`. Bindable.
         */
        displaceable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Per-item opt-out for user-driven resize. When `false`, this cell shows
         * no corner grip and the keyboard resize toggle does nothing for it,
         * regardless of the parent `CellGrid`'s `resizeEnabled`.
         *
         * Independent of `movable`: an item that cannot be
         * picked up can still be resized. Has no effect when the parent's
         * `resizeEnabled` is `false`. Default `true`. Bindable.
         */
        resizable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Per-item opt-out for user-driven rotation (`R` key). When `false`,
         * pressing `R` on this cell (standalone or during keyboard drag) does
         * nothing and `aria-keyshortcuts="r"` is omitted, regardless of the
         * parent `CellGrid`'s `rotateEnabled`.
         *
         * Independent of `movable`: an item that cannot be picked up can still
         * be rotated in place unless `rotatable` is `false`. Has no effect when
         * the parent's `rotateEnabled` is `false`. Default `true`. Bindable.
         */
        rotatable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Inner-grid column count for items that contain other items.
         * Default `1`. When `innerColumns === 1 && innerRows === 1` the
         * item is "atomic": it has no inner grid, rejects `"Nest"` drops, and
         * renders only its own `title` / `subtitle` / `content`. When
         * either is greater than `1` the item is a "container": it
         * renders its own CSS Grid inside its outer footprint with
         * `innerColumns` x `innerRows` cells, and accepts children whose
         * `parentKey` names its `key`. Children's `column` /
         * `row` / `columnSpan` / `rowSpan` are interpreted in the
         * container's inner coordinate space.
         *
         * The container's outer footprint is governed by `columnSpan` /
         * `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
         * subdivide that footprint, they do not enlarge it.
         *
         * Setting either value while the item already has nested
         * children whose coordinates fall outside the new inner frame is
         * undefined-behaviour for the consumer to resolve (the renderer
         * clamps; no automatic re-layout).
         *
         * Bindable.
         */
        innerColumns: {
          type: "int",
          group: "Behavior",
          defaultValue: 1
        },
        /**
         * Inner-grid row count. See `innerColumns` for the full container
         * semantics. Default `1`. Bindable.
         */
        innerRows: {
          type: "int",
          group: "Behavior",
          defaultValue: 1
        },
        /**
         * `key` of the container item that holds this
         * one. Empty (the default) places the item in the root frame,
         * and so does a key that names no sibling or that names the
         * owning grid itself. A key resolving to this item or to one
         * of its own descendants is logged and treated as root.
         *
         * This and `key` are plain identifiers scoped
         * to the owning grid. Literal values written in a view are a
         * first-class use: nesting needs no service, no foreign key
         * and no model at all.
         *
         * The property is also bindable, which is what lets nesting
         * come from data. A self-referential parent column on a flat
         * collection binds straight onto it, so an aggregation-bound
         * `items` binding produces real nesting. Against a service
         * whose rows always carry a parent id, root-level rows name
         * the grid's frame rather than a sibling, which is why an
         * unmatched key is root and not an error.
         */
        parentKey: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Whether this item takes part in the grid at all. An
         * invisible item is not rendered, is not an occupant for
         * collision resolution, is not a drop target, and is not
         * reachable by keyboard navigation. An invisible container
         * takes its inner frame and its children with it.
         *
         * Expresses an existence condition that position alone cannot:
         * `ManagedObject#validateProperty` maps a bound `null` to the
         * property default, so an unplaced item binds to column 1,
         * row 1 along with every other unplaced item. Bind
         * `visible="{= ${somePosition} !== null }"` to keep those off
         * the grid instead. Default `true`. Bindable.
         */
        visible: {
          type: "boolean",
          group: "Data",
          defaultValue: true
        }
      },
      aggregations: {
        /**
         * Optional custom content rendered inside the cell. When the aggregation
         * is non-empty, the parent renderer renders these controls in place of
         * the default `title` / `subtitle` `<span>`s; when empty, the renderer
         * falls back to `title` / `subtitle`. Use one or the other, not both.
         *
         * The cell does not size custom content automatically. Content controls
         * inherit the cell's grid track size; consumers control overflow,
         * padding, and inner layout themselves (e.g. via a `VBox` with a fixed
         * height, or by styling the content in a consumer stylesheet).
         *
         * On container items (`innerColumns > 1 || innerRows > 1`), `content`
         * is ignored with a console warning; containers render their header
         * (`title` / `subtitle`) and inner grid instead.
         */
        content: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "content"
        }
      },
      defaultAggregation: "content"
    },
    constructor: function _constructor(id, settings) {
      Element.prototype.constructor.call(this, id, settings);
    },
    /**
     * Returns the effective column/row spans accounting for item rotation.
     * At 90/270 degrees, columnSpan and rowSpan are swapped.
     */
    getEffectiveSpans: function _getEffectiveSpans() {
      const r = this.getRotation();
      if (r === 90 || r === 270) {
        return {
          columnSpan: this.getRowSpan(),
          rowSpan: this.getColumnSpan()
        };
      }
      return {
        columnSpan: this.getColumnSpan(),
        rowSpan: this.getRowSpan()
      };
    },
    setInnerColumns: function _setInnerColumns(value) {
      return this.setProperty("innerColumns", this._clampInnerDimension("innerColumns", value));
    },
    setInnerRows: function _setInnerRows(value) {
      return this.setProperty("innerRows", this._clampInnerDimension("innerRows", value));
    },
    _clampInnerDimension: function _clampInnerDimension(name, value) {
      if (value == null) return value;
      if (value < 1) {
        Log.warning(`CellGridItem: '${name}' value ${value} is below 1. Clamping to 1.`, undefined, "ui5.misc.util.spatial.cellgrid.CellGridItem");
        return 1;
      }
      return value;
    },
    /**
     * Whether this item is a container (has an inner grid that holds
     * nested children). Equivalent to `innerColumns > 1 || innerRows > 1`.
     */
    isContainer: function _isContainer() {
      return this.getInnerColumns() > 1 || this.getInnerRows() > 1;
    },
    /**
     * Direct children of this item: visible items of the same grid whose
     * `parentKey` resolves to this item's `key`, in aggregation
     * order. Empty while the item has no grid.
     */
    getChildItems: function _getChildItems() {
      return this._nestIndex()?.childrenOf.get(this) ?? [];
    },
    /**
     * The owning grid's resolved nesting index, or `null` while the item
     * has no grid (newly constructed, or aggregated elsewhere).
     */
    _nestIndex: function _nestIndex() {
      return this.getParent()?._getNestIndex?.() ?? null;
    },
    /**
     * Number of direct children of this item. Equivalent to
     * `getChildItems().length`. Not a nesting level: use
     * {@link #getAncestorItems} for that.
     */
    getChildItemCount: function _getChildItemCount() {
      return this.getChildItems().length;
    },
    /**
     * Walks the resolved parent chain upward, returning ancestors
     * root-first and excluding this item. Returns `[]` for a root-level
     * item and for an item with no grid. Useful for consumer-side depth
     * caps in `dropFilter`.
     *
     * Scoped to one grid by construction, since a key index only covers
     * the items of the grid that built it.
     */
    getAncestorItems: function _getAncestorItems() {
      const index = this._nestIndex();
      if (!index) return [];
      const chain = [];
      let parent = index.parentOf.get(this) ?? null;
      while (parent) {
        chain.unshift(parent);
        parent = index.parentOf.get(parent) ?? null;
      }
      return chain;
    }
  });
  return CellGridItem;
});
//# sourceMappingURL=CellGridItem-dbg.js.map
