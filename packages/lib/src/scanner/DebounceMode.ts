/**
 * How `ScannerInput` handles repeated Enter gestures when `debounceMs > 0`.
 *
 * - `Trailing`: collapse consecutive Enters within `debounceMs` into a single
 *   trailing `submit` (last value wins); `clearOnSubmit` runs with the
 *   trailing submit.
 * - `Leading`: submit (and clear if `clearOnSubmit`) immediately on the first
 *   Enter, then ignore all subsequent Enters for `debounceMs` (use for
 *   hardware double-Enter `\r\r` suppression).
 * - `Dedupe`: submit (and clear if `clearOnSubmit`) immediately on Enter,
 *   suppressing only repeat scans whose incoming `rawValue` (checked *before*
 *   `parser` runs) matches either the previous `rawValue` or the previous
 *   committed parsed value within `debounceMs`, while allowing distinct rapid
 *   scans through immediately (use for accidental double-scans of the same
 *   barcode).
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum()`.
 * Access the runtime enum object via the library namespace on
 * `ui5/misc/util/library`. Do not import this file directly at runtime.
 * For TypeScript type checking, `import type` is fine.
 *
 * @namespace ui5.misc.util.scanner
 * @since 0.1.0
 */
type DebounceMode = "Trailing" | "Leading" | "Dedupe";

export default DebounceMode;
