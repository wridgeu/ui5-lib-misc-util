/**
 * How many items may be displaced by a single swap-drop on `CellGrid`.
 *
 * - `None`: swapping is disabled; drops onto occupied cells are blocked.
 * - `Single`: only swaps where the dragged item collides with exactly one
 *   other item are allowed.
 * - `Multi`: any collision count is eligible; all displaced items are
 *   relocated together. Paired with {@link PlacementMode}:
 *   - `Strict` + `Multi` requires all displaced items to tile exactly within
 *     the dragged item's source rectangle; otherwise the drop is blocked.
 *   - `NearestFit` + `Multi` searches for valid positions via ordered-greedy
 *     placement with bounded backtracking.
 *
 * Registered as a UI5 enum in library.ts via DataType.registerEnum(). Access
 * the runtime enum object via the library namespace on `ui5/misc/util/library`.
 * Do not import this file directly at runtime (UI5 treats such imports as
 * deprecated pseudo-module access). For TypeScript type checking, `import type`
 * is fine.
 *
 * @namespace ui5.misc.util.gridvis.cellgrid
 * @since 0.1.0
 */
type SwapMode = "None" | "Single" | "Multi";

export default SwapMode;
