/**
 * Scope of space redistribution for absent row gaps (`fillDirection: "Row"`).
 * Applies only to row gaps, not to column segments (`fillDirection: "Column"`).
 *
 * Registered as a UI5 enum in library.ts via DataType.registerEnum(). Access
 * the runtime enum object via the library namespace on `ui5/misc/util/library`.
 * Do not import this file directly at runtime.
 *
 * @namespace ui5.misc.util.spatial.dynamicgrid
 * @since 0.1.0
 */
type FillScope = "All" | "Neighbors";

export default FillScope;
