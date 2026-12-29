/**
 * How the operator completed confirmation (emitted as the `method` parameter
 * of `ConfirmAction`'s `confirm` event).
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum()`.
 * Access the runtime enum object via `ConfirmMethod` on `ui5/misc/util/library`.
 * Do not import this file directly at runtime; use `import type` for
 * TypeScript type checking.
 *
 * @namespace ui5.misc.util.actions
 * @since 0.1.0
 */
type ConfirmMethod = "slide" | "hold" | "keyboard" | "tap";

export default ConfirmMethod;
