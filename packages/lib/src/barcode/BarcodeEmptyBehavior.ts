/**
 * Controls how `Barcode` renders when its `value` property is empty or
 * whitespace-only (common while an OData binding is still loading).
 *
 * - `Placeholder`: Render a subtle, visually distinct empty placeholder frame
 *   so missing data is obvious without firing an error.
 * - `Collapse`: Hide the control surface when empty (`display: none` / zero
 *   footprint) until a non-empty value arrives.
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum()`.
 * Access the runtime enum object via `BarcodeEmptyBehavior` on
 * `ui5/misc/util/library`. Do not import this file directly at runtime;
 * use `import type` for TypeScript type checking.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
type BarcodeEmptyBehavior = "Placeholder" | "Collapse";

export default BarcodeEmptyBehavior;
