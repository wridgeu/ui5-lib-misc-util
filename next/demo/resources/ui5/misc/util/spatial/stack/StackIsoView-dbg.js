sap.ui.define(["./StackHelper", "./StackViewBase", "./StackIsoViewRenderer"], function (___StackHelper, __StackViewBase, __StackIsoViewRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const createIsometricProjection = ___StackHelper["createIsometricProjection"];
  const StackViewBase = _interopRequireDefault(__StackViewBase);
  const StackIsoViewRenderer = _interopRequireDefault(__StackIsoViewRenderer);
  /**
   * Isometric 3D visualization control for stacked items on a load carrier
   * (e.g. cartons, crates, drums, and slip-sheets on a Euro pallet).
   *
   * Syncs with sibling `StackElevationView` and `StackLayerView` controls via
   * standard UI5 two-way bindings on `items`, `selectedKey`, `activeLayer`,
   * and `orientation`.
   *
   * Extension points:
   * - Register custom item shapes via `registerStackShape` or override
   *   `resolveShapeRenderer` on a subclass.
   * - Override {@link createProjection} in a subclass to plug in a custom
   *   `StackProjectionStrategy` (e.g. dimetric or cabinet projection).
   * - Override `StackIsoViewRenderer` hooks by declaring a partial
   *   `static renderer = { apiVersion: 4, renderOverlay() { ... } }` on a
   *   subclass; UI5 derives it from `StackIsoViewRenderer` via `Renderer.extend`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  const StackIsoView = StackViewBase.extend("ui5.misc.util.spatial.stack.StackIsoView", {
    renderer: StackIsoViewRenderer,
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
         * Clamped to `[0.05, 1]`.
         */
        dimmedLayerOpacity: {
          type: "float",
          group: "Appearance",
          defaultValue: 0.2
        },
        /**
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
         * Controls aspect ratio; the SVG scales to fit the container width.
         */
        viewBoxWidth: {
          type: "int",
          group: "Dimension",
          defaultValue: 440
        },
        /** Logical SVG viewBox height in pixels (clamped to a minimum of `120`). */
        viewBoxHeight: {
          type: "int",
          group: "Dimension",
          defaultValue: 300
        }
      }
    },
    constructor: function _constructor(id, settings) {
      StackViewBase.prototype.constructor.call(this, id, settings);
    },
    /**
     * Extension hook returning the 3D-to-2D projection strategy for rendering.
     * Subclasses can override this to customize axonometric angles or framing.
     */
    createProjection: function _createProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, viewWidth, viewHeight, orientedBoxes = []) {
      return createIsometricProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, viewWidth, viewHeight, 28, orientedBoxes);
    }
  });
  return StackIsoView;
});
//# sourceMappingURL=StackIsoView-dbg.js.map
