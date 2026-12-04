/**
 * Built-in geometric shape presets for `StackItem`.
 *
 * - `Box`: Standard closed rectangular carton or case.
 * - `OpenCrate`: Open-top container (tote, KLT, wire basket) showing an inner rim.
 * - `Cylinder`: Cylindrical load (drum, barrel, roll) rendered with curved faces.
 * - `Sheet`: Thin flat separator (slip-sheet, tier divider, interlayer pad).
 *
 * Additional custom shapes can be registered at runtime via
 * `registerStackShape` in `ui5/misc/util/spatial/stack/StackShapeRegistry`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
type StackShape = "Box" | "OpenCrate" | "Cylinder" | "Sheet" | (string & {});
export default StackShape;
