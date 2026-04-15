/**
 * Axis of space redistribution when a cell is absent.
 *
 * Registered as a UI5 enum in library.ts via DataType.registerEnum(). Access
 * the runtime enum object via the library namespace on `ui5/misc/util/library`.
 * Do not import this file directly at runtime (UI5 treats such imports as
 * deprecated pseudo-module access and they resolve to undefined in the
 * browser). For TypeScript type checking, `import type` is fine.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
 */
type FillDirection = "Row" | "Column" | "None";

export default FillDirection;
