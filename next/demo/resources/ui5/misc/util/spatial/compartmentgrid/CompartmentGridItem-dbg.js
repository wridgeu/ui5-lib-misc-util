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
   * @namespace ui5.misc.util.spatial.compartmentgrid
   * @since 0.1.0
   */
  const CompartmentGridItem = Element.extend("ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem", {
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Identifier of the compartment (typically its sub-HU's Huident).
         * Rendered as `data-compartmentgrid-key`, matched against
         * `CompartmentGrid.selectedKey` (when `selectionEnabled` is `true` or set
         * programmatically), and reported by `itemPress`. Keyless items (`key=""`)
         * cannot own selection and leave `selectedKey` unchanged when activated.
         * Press and focus resolve the activated item by its DOM element, while
         * selection highlights every item whose `key` matches `selectedKey` (so
         * keep keys unique within one grid; with duplicates, all matching items
         * highlight together).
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
        /**
         * Number of columns this item covers. Default `1`. Grows away from the
         * parent `CompartmentGrid.startCorner` (toward higher logical columns),
         * which also determines visual reading order. Clamped at render time
         * (with a console warning) to at least `1` and at most the remaining
         * columns within grid bounds from `logPos`.
         */
        columnSpan: {
          type: "int",
          group: "Data",
          defaultValue: 1
        },
        /**
         * Number of rows this item covers. Default `1`. Grows away from the
         * parent `CompartmentGrid.startCorner` (toward higher logical rows),
         * which also determines visual reading order. Clamped at render time
         * (with a console warning) to at least `1` and at most the remaining
         * rows within grid bounds from `logPos`.
         */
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
         * `ui5MiscUtilCompartmentGridItem--{state}` on the item cell.
         * Built-in `sap.ui.core.ValueState` names (`Error`, `Warning`,
         * `Success`, `Information`) match case-insensitively; `"None"`
         * normalizes to `""` (no state class or screen-reader text). Avoid
         * the control's reserved modifier suffixes (`selected`, `empty`,
         * `sharp`), which collide with built-in BEM classes. See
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
