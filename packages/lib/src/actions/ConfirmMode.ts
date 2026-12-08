/**
 * Interaction mode for `ConfirmAction`.
 *
 * - `Slide`: Operator drags a thumb horizontally across the track to confirm
 *   (with a two-step Arm -> Confirm fallback for keyboard and single-pointer
 *   accessibility).
 * - `Hold`: Operator presses and holds the control for `holdDurationMs` while
 *   a progress fill (`Bar`, `CircleFill`, or `CircleRing` via `holdVariant`)
 *   advances across the surface (with a two-step Arm -> Confirm fallback for
 *   keyboard accessibility).
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum()`.
 * Access the runtime enum object via `ConfirmMode` on `ui5/misc/util/library`.
 * Do not import this file directly at runtime; use `import type` for
 * TypeScript type checking.
 *
 * @namespace ui5.misc.util.actions
 * @since 0.2.0
 */
type ConfirmMode = "Slide" | "Hold";

export default ConfirmMode;
