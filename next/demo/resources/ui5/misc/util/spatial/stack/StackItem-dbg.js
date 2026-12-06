sap.ui.define(["sap/ui/core/Element"], function (Element) {
  "use strict";

  /**
   * A 3D placed item inside a `spatial/stack` view (`StackIsoView`, `StackElevationView`,
   * or `StackLayerView`). Represents one handling unit, carton, crate, drum, or
   * divider placed at physical coordinates `(x, y, z)` on a load carrier.
   *
   * Rendered exclusively by the owning `StackViewBase` subclass renderer; this
   * element does not render its own DOM.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  const StackItem = Element.extend("ui5.misc.util.spatial.stack.StackItem", {
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /** Stable unique identifier (e.g. HU number). Matched against `selectedKey`. */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /** Left-edge offset along the carrier length (X axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`. */
        x: {
          type: "float",
          group: "Dimension",
          defaultValue: 0
        },
        /** Back-edge offset along the carrier width (Y axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`. */
        y: {
          type: "float",
          group: "Dimension",
          defaultValue: 0
        },
        /** Bottom-face elevation above the carrier deck (Z axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`. Negative values clamp to `0`. */
        z: {
          type: "float",
          group: "Dimension",
          defaultValue: 0
        },
        /** Item extent along the X axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning. */
        length: {
          type: "float",
          group: "Dimension",
          defaultValue: 100
        },
        /** Item extent along the Y axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning. */
        width: {
          type: "float",
          group: "Dimension",
          defaultValue: 100
        },
        /** Item extent along the Z axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning. */
        height: {
          type: "float",
          group: "Dimension",
          defaultValue: 100
        },
        /**
         * Optional item weight in the same unit as the parent view's `weightUnit`
         * (e.g. `kg`). Negative or non-finite values clamp to `0` with a warning.
         */
        weight: {
          type: "float",
          group: "Data",
          defaultValue: 0
        },
        /**
         * Optional 1-based seat layer: the layer the item stands in.
         * When `0` (default), the view automatically infers layers by grouping
         * items with matching `z` elevations. A taller item also occupies the
         * layers above its seat that its height reaches into (see `activeLayer`).
         */
        layer: {
          type: "int",
          group: "Data",
          defaultValue: 0
        },
        /**
         * Geometric shape preset (`"Box"`, `"OpenCrate"`, `"Cylinder"`, `"Sheet"`)
         * or any custom shape name registered via `registerStackShape`.
         */
        shape: {
          type: "ui5.misc.util.spatial.stack.StackShape",
          group: "Appearance",
          defaultValue: "Box"
        },
        /**
         * Optional packaging/HU category token (`[A-Za-z0-9_-]+`) written as
         * `.ui5MiscUtilStackItem--cat-{category}` so consumers can style
         * distinct packaging materials via CSS/SVG patterns independently of `state`.
         */
        category: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /** Primary display label (defaults to `key` when empty). */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Secondary display label (e.g. dimensions or material). Always included in the
         * accessible description and tooltip across all views, and visually rendered on
         * canvas only in `StackLayerView` (when `showLabels="Always"` or item height is
         * `>= 42` SVG px).
         */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Semantic state following the shared library state contract:
         * `"error"`, `"warning"`, `"success"`, `"information"` (case-insensitive),
         * `"none"` / `""`, or any safe custom CSS token. Reserved modifier suffixes
         * that must not be used as custom states: `"selected"`, `"dimmed"`,
         * `"continued"`, `"overhang"`, `"exceedsHeight"`, `"backRow"`, and `"cat-*"`.
         *
         * See `docs/controls/contracts.md#state-styling-contract`.
         */
        state: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Optional 1-based build/packing sequence order. Values `> 0` render a `#N` prefix
         * as part of the item label (and `"Step N"` in ARIA) when `showSequence="true"` on
         * the parent view; visual prefixes are hidden when `showLabels="Never"` or
         * suppressed by `showLabels="Auto"`.
         */
        sequence: {
          type: "int",
          group: "Data",
          defaultValue: 0
        },
        /** When `false`, the item is omitted from layout, diagnostics, and rendering. */
        visible: {
          type: "boolean",
          group: "Appearance",
          defaultValue: true
        }
      }
    },
    constructor: function _constructor(id, settings) {
      Element.prototype.constructor.call(this, id, settings);
    },
    /**
     * Converts this UI5 element into a plain `StackBoxInput` geometry object
     * consumed by `StackHelper`.
     *
     * @internal
     */
    toGeometry: function _toGeometry() {
      return {
        key: this.getKey(),
        x: this.getX(),
        y: this.getY(),
        z: this.getZ(),
        length: this.getLength(),
        width: this.getWidth(),
        height: this.getHeight(),
        weight: this.getWeight(),
        layer: this.getLayer(),
        shape: this.getShape(),
        category: this.getCategory(),
        title: this.getTitle(),
        subtitle: this.getSubtitle(),
        state: this.getState(),
        sequence: this.getSequence(),
        visible: this.getVisible(),
        ref: this
      };
    }
  });
  return StackItem;
});
//# sourceMappingURL=StackItem-dbg.js.map
