/**
 * Visual semantic type for `ConfirmAction`, aligned with SAP Fiori button
 * emphasis and semantic color roles.
 *
 * - `Default`: Neutral secondary confirmation action.
 * - `Emphasized`: Primary confirmation action (use at most once per page).
 * - `Accept`: Positive semantic action (for example, Approve, Post Goods Issue).
 * - `Reject`: Negative/destructive semantic action (for example, Cancel Warehouse Task).
 * - `Attention`: Cautionary semantic action (for example, Confirm Zero Stock / Short Pick).
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum()`.
 * Access the runtime enum object via `ConfirmActionType` on
 * `ui5/misc/util/library`. Do not import this file directly at runtime; use
 * `import type` for TypeScript type checking.
 *
 * @namespace ui5.misc.util.actions
 * @since 0.2.0
 */
type ConfirmActionType = "Default" | "Emphasized" | "Accept" | "Reject" | "Attention";

export default ConfirmActionType;
