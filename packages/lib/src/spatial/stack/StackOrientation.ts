/**
 * Four-way viewing orientation shared across `spatial/stack` controls.
 *
 * - `Front`: viewer looks at the front edge (`y = baseWidth`), X runs left-to-right.
 * - `Right`: rotated 90° clockwise around the stack center; viewer looks at the right edge (`x = baseLength`).
 * - `Back`: rotated 180°; viewer looks at the back edge (`y = 0`).
 * - `Left`: rotated 270° clockwise; viewer looks at the left edge (`x = 0`).
 *
 * Consumers can two-way bind `orientation` across `StackIsoView`,
 * `StackElevationView`, and `StackLayerView` to rotate all views together,
 * or bind each control independently.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
type StackOrientation = "Front" | "Right" | "Back" | "Left";
export default StackOrientation;
