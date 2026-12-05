sap.ui.define(["sap/ui/core/Element"], function (Element) {
  "use strict";

  /**
   * A single cell of a {@link ui5.misc.util.spatial.dynamicgrid.DynamicGrid DynamicGrid}.
   *
   * Carries its 1-based grid position (`gridX`, `gridY`), span (`spanX`, `spanY`),
   * presence flag, redistribution hints (`fillDirection`, `fillScope`) and display
   * fields (`title`, `subtitle`, `state`, `customClass`). Children in the default
   * `content` aggregation may supply custom cell content rendered by `DynamicGrid`.
   *
   * @namespace ui5.misc.util.spatial.dynamicgrid
   * @since 0.1.0
   */
  const DynamicGridItem = Element.extend("ui5.misc.util.spatial.dynamicgrid.DynamicGridItem", {
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Optional domain key identifying this item for `DynamicGrid.selectedKey`
         * highlighting. When empty, `getKey()` returns the coordinate key
         * `"{gridX}-{gridY}"`, which `DynamicGrid.selectedKey` matches against.
         */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * 1-based column position in the grid (`1..maxCols`). Items positioned
         * outside `[1, maxCols]` are rejected from layout with a `sap/base/Log`
         * warning; when multiple items overlap the same cell, first-wins applies
         * (in aggregation order) and later overlapping items are dropped with a warning.
         */
        gridX: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * 1-based row position in the grid (`1..maxRows`). Items positioned
         * outside `[1, maxRows]` are rejected from layout with a `sap/base/Log`
         * warning; when multiple items overlap the same cell, first-wins applies
         * (in aggregation order) and later overlapping items are dropped with a warning.
         */
        gridY: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Number of columns this item spans (>= 1). Multi-column spanning items
         * are rigid during column-gap redistribution (they keep their natural
         * vertical position and height and do not expand into adjacent column
         * gaps).
         */
        spanX: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Number of rows this item spans (>= 1). Spanning items are rigid
         * during row-gap redistribution (they keep their authored span and do
         * not expand into adjacent row gaps).
         */
        spanY: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Whether the cell is present (`true`) or an absent gap (`false`)
         * whose track space may be redistributed. When `false`, no cell DOM
         * is rendered and display/content/key/tooltip properties (`title`,
         * `subtitle`, `state`, `customClass`, `content`, `key`, `tooltip`)
         * are ignored.
         */
        present: {
          type: "boolean",
          group: "Data",
          defaultValue: true
        },
        /**
         * Redistribution axis used when `present` is `false`: `"Row"`, `"Column"`,
         * or `"None"`. Ignored when `present="true"`. Setting `"None"` acts as a
         * redistribution barrier and keeps the cell uncovered so a placeholder
         * renders when `showPlaceholders="true"`.
         */
        fillDirection: {
          type: "ui5.misc.util.spatial.dynamicgrid.FillDirection",
          group: "Behavior",
          defaultValue: "Row"
        },
        /**
         * Redistribution scope for absent row gaps (`present="false"` and
         * `fillDirection="Row"`): `"All"` (whole row) or `"Neighbors"` (adjacent
         * cells only). Ignored when `present="true"` or when
         * `fillDirection !== "Row"`. Evaluated row-wide: if any absent item in the
         * row specifies `"Neighbors"`, that row uses `"Neighbors"` unless the row
         * contains a multi-row spanning item (`spanY > 1`), which falls back to
         * `"All"`.
         */
        fillScope: {
          type: "ui5.misc.util.spatial.dynamicgrid.FillScope",
          group: "Behavior",
          defaultValue: "All"
        },
        /** Primary label rendered in the cell when no `content` aggregation is supplied. */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /** Secondary label rendered below the title when no `content` aggregation is supplied. */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * State string written as the CSS class suffix
         * `ui5MiscUtilDynamicGridCell--{state}` on the cell. Avoid `"selected"`,
         * which collides with the selection class managed by
         * `DynamicGrid.selectedKey`. See
         * [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /** Additional space-separated CSS class(es) appended to the rendered cell element. */
        customClass: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        }
      },
      aggregations: {
        /** Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels. */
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
     * Returns the item's explicit `key` property when set, falling back to the
     * `gridX-gridY` coordinate key.
     */
    getKey: function _getKey() {
      const explicit = this.getProperty("key");
      return explicit || `${this.getGridX()}-${this.getGridY()}`;
    },
    /**
     * Snapshot of this element as a plain `EngineItem` suitable for GridEngine.
     * `ref` is set to this element so the renderer can map engine rects back.
     *
     * @internal
     */
    toEngineItem: function _toEngineItem() {
      return {
        gridX: this.getGridX(),
        gridY: this.getGridY(),
        spanX: this.getSpanX(),
        spanY: this.getSpanY(),
        present: this.getPresent(),
        fillDirection: this.getFillDirection(),
        fillScope: this.getFillScope(),
        ref: this,
        label: this.getProperty("key") || this.getTitle() || this.getId()
      };
    }
  });
  /** Returns the `x-y` cell key for raw coordinates (when no item is in hand). */
  DynamicGridItem.keyOfXY = function keyOfXY(x, y) {
    return `${x}-${y}`;
  };
  return DynamicGridItem;
});
//# sourceMappingURL=DynamicGridItem-dbg.js.map
