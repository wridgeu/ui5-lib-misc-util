/**
 * The visual corner of the rendered grid that maps to LogPos 1,1.
 *
 * `TopLeft` is the identity; the other three values mirror the grid
 * horizontally, vertically, or both. `CompartmentGrid` interprets LogPos in its
 * logical coordinate space and applies this property as a rendering
 * transform when placing items onto CSS Grid tracks.
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum`.
 *
 * @namespace ui5.misc.util.gridvis.compartmentgrid
 * @since 0.1.0
 */
type StartCorner = "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight";

export default StartCorner;
