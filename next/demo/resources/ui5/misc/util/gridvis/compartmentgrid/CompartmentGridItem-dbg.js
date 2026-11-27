sap.ui.define(["sap/ui/core/Element"], function (Element) {
  "use strict";

  /**
   * A compartment element inside a `CompartmentGrid`. Represents one sub-HU occupying
   * a logical position inside the parent handling unit.
   *
   * Placement is driven by `logPos` (2-digit row/column encoding in 11..99)
   * plus optional `columnSpan` and `rowSpan`. Default span is 1x1.
   *
   * Rendered exclusively by the parent `CompartmentGrid`'s renderer; this element
   * does not render its own DOM.
   *
   * @namespace ui5.misc.util.gridvis.compartmentgrid
   * @since 0.1.0
   */
  const CompartmentGridItem = Element.extend("ui5.misc.util.gridvis.compartmentgrid.CompartmentGridItem", {
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Identifier of the compartment (typically its sub-HU's Huident).
         * The control resolves items by it: `selectedKey` matches it, a
         * press or focus is traced back from the rendered
         * `data-compartmentgrid-key` attribute to the first item with that
         * key, and `itemPress` reports it. Keys must therefore be unique
         * within one grid; with duplicates, pressing any of them selects
         * the first.
         */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Required two-digit decimal 11..99. Tens digit (1..9) = row,
         * ones digit (1..9) = column. The metadata default value `0`
         * is parsed as invalid: any item whose `logPos` is omitted,
         * mis-bound, or set to a multiple of 10 (column 0) is dropped
         * from rendering and a console warning naming the item key
         * is emitted via `Log.warning`. Bind a real position; the
         * default is a sentinel, not a usable value.
         */
        logPos: {
          type: "int",
          group: "Data",
          defaultValue: 0
        },
        /** Number of columns this item covers. Default 1. */
        columnSpan: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /** Number of rows this item covers. Default 1. */
        rowSpan: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /** Optional display title; rendered when `content` is empty. */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /** Optional display subtitle; rendered when `content` is empty. */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * State string written as the CSS class suffix
         * `ui5MiscUtilCompartmentGridItem--{state}` on the item cell. See
         * [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        }
      },
      aggregations: {
        /**
         * Optional consumer-supplied content. When non-empty, suppresses
         * the default `title` / `subtitle` rendering for this item.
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
    }
  });
  return CompartmentGridItem;
});
//# sourceMappingURL=CompartmentGridItem-dbg.js.map
