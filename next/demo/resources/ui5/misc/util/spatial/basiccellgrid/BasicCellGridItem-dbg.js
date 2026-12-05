sap.ui.define(["sap/ui/core/Element"], function (UI5Element) {
  "use strict";

  /**
   * A grid cell element for the {@link ui5.misc.util.spatial.basiccellgrid.BasicCellGrid BasicCellGrid}
   * control. Carries its 1-based grid position (`column`, `row`), span
   * (`columnSpan`, `rowSpan`), display fields (`title`, `subtitle`, `state`),
   * the `movable` / `displaceable` drag-and-drop opt-outs, and an optional
   * `content` aggregation for arbitrary nested controls. Does not render its
   * own DOM; the parent BasicCellGrid's renderer handles all rendering.
   *
   * @namespace ui5.misc.util.spatial.basiccellgrid
   * @since 0.1.0
   */
  const BasicCellGridItem = UI5Element.extend("ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem", {
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Consumer-defined key identifying this item. The library never
         * resolves items by it, but keyboard drag announcements read
         * `title || key` (falling back to `key` when `title` is empty),
         * it is rendered as `data-basiccellgrid-key`, and console
         * warnings name the item by it. Keep `title` or `key` non-empty
         * and human-readable for screen-reader users.
         */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /** 1-based column position in the grid. */
        column: {
          type: "int",
          group: "Appearance",
          defaultValue: 1
        },
        /** 1-based row position in the grid. */
        row: {
          type: "int",
          group: "Appearance",
          defaultValue: 1
        },
        /**
         * Number of columns this item spans. Must be >= 1; clamped visually at
         * render time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        columnSpan: {
          type: "int",
          group: "Appearance",
          defaultValue: 1
        },
        /**
         * Number of rows this item spans. Must be >= 1; clamped visually at
         * render time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        rowSpan: {
          type: "int",
          group: "Appearance",
          defaultValue: 1
        },
        /** Primary label rendered in the cell when no `content` aggregation is supplied. */
        title: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /** Secondary label rendered below the title when no `content` aggregation is supplied. */
        subtitle: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * State string written as the CSS class suffix
         * `ui5MiscUtilBasicCellGridCell--{state}` on the cell. Avoid the
         * control's reserved modifier suffixes (`sharp`, `immovable`,
         * `nonDisplaceable`, `keyboardDragging`), which collide with
         * built-in BEM state classes. See
         * [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
         * up by mouse or keyboard and `dragStart` never fires for it. It can
         * still be swapped out of its cell by another item's drop unless
         * `displaceable` is `false` too. The `press` event still fires. The
         * rendered cell carries `ui5MiscUtilBasicCellGridCell--immovable`,
         * styled by default with dimmed opacity, `default` cursor, and a lock
         * marker (tunable via `--ui5MiscUtilBasicCellGridCell-immovableOpacity`,
         * `-immovableCursor`, and `-immovableMarker`). Default `true`. Bindable.
         */
        movable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Drop side of drag-and-drop. When `false`, the item is never chosen
         * as a swap target: a drop onto it resolves to `"Blocked"`. It can
         * still be picked up itself unless `movable` is `false` too. The
         * rendered cell carries `ui5MiscUtilBasicCellGridCell--nonDisplaceable`,
         * styled by default with a pin marker (tunable via
         * `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker`). Default `true`. Bindable.
         */
        displaceable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Whether this item takes part in the grid at all. An
         * invisible item is not rendered, is not a collision
         * occupant, is not a drop target, and is not reachable by
         * keyboard navigation.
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
          group: "Appearance",
          defaultValue: true
        }
      },
      defaultAggregation: "content",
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
         */
        content: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "content"
        }
      }
    },
    constructor: function _constructor(id, settings) {
      UI5Element.prototype.constructor.call(this, id, settings);
    }
  });
  return BasicCellGridItem;
});
//# sourceMappingURL=BasicCellGridItem-dbg.js.map
