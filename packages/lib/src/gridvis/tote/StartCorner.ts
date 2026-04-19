/**
 * The visual corner of the rendered grid that maps to LogPos 1,1.
 *
 * `TopLeft` is the identity; the other three values mirror the grid
 * horizontally, vertically, or both. `Tote` interprets LogPos in its
 * logical coordinate space and applies this property as a rendering
 * transform when placing segments onto CSS Grid tracks.
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum`.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
type StartCorner = "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight";

export default StartCorner;
