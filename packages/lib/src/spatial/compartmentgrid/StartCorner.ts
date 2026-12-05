/**
 * The visual corner of the rendered grid that maps to LogPos 1,1.
 *
 * `TopLeft` is the identity; the other three values mirror the grid
 * horizontally, vertically, or both. `CompartmentGrid` interprets LogPos in its
 * logical coordinate space and applies this property as a rendering
 * transform when placing items onto CSS Grid tracks.
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum`.
 * Import runtime values from `ui5/misc/util/library` (`StartCorner`), never
 * from this type-only module.
 *
 * RTL note: `StartCorner` mirrors logical coordinates onto CSS Grid tracks in
 * inline-start order. Under RTL (`dir="rtl"`), CSS Grid flows columns from
 * right to left, so `TopLeft` maps to the visual top-right corner and
 * `TopRight` maps to the visual top-left corner.
 *
 * @namespace ui5.misc.util.spatial.compartmentgrid
 * @since 0.1.0
 */
type StartCorner = "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight";

export default StartCorner;
