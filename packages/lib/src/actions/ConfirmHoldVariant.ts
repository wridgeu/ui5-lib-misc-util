/**
 * Visual presentation of `ConfirmAction` when `mode` is `"Hold"`.
 *
 * - `Bar`: Rectangular button with a horizontal linear progress fill (default).
 * - `CircleFill`: Circular button with an outward-growing radial fill from the
 *   center and a synchronized circular contrast-inverted label layer.
 * - `CircleRing`: Circular button with an SVG radial progress ring sweeping
 *   clockwise around the perimeter.
 *
 * Ignored when `mode` is `"Slide"`.
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum()`.
 * Access the runtime enum object via `ConfirmHoldVariant` on
 * `ui5/misc/util/library`. Do not import this file directly at runtime; use
 * `import type` for TypeScript type checking.
 *
 * @namespace ui5.misc.util.actions
 * @since 0.1.0
 */
type ConfirmHoldVariant = "Bar" | "CircleFill" | "CircleRing";

export default ConfirmHoldVariant;
