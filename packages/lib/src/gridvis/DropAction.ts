/**
 * The outcome a drag gesture resolves to on CellGrid/BasicCellGrid, surfaced
 * as the `action` parameter of `dropRequested` and `drop`.
 *
 * `"Swap"` is only reachable with `swapMode` set to `"Single"` or `"Multi"`
 * on `CellGrid` (or `dropSwapEnabled` set on `BasicCellGrid`); `"Blocked"`
 * covers an occupied target, a non-displaceable occupant and a `dropFilter`
 * veto alike.
 * The drop indicator paints `"Move"` through its `--valid` class, so the CSS
 * suffix and the value deliberately differ.
 *
 * `"Nest"` and `"Unnest"` cross coordinate frames and are only reachable on
 * CellGrid with nesting enabled: `"Nest"` drops into a container
 * item's inner grid, `"Unnest"` drops back out into the root grid. BasicCellGrid
 * resolves neither.
 *
 * Registered as a UI5 enum in library.ts via DataType.registerEnum(). Access
 * the runtime enum object via the library namespace on `ui5/misc/util/library`.
 * Do not import this file directly at runtime (UI5 treats such imports as
 * deprecated pseudo-module access and they resolve to undefined in the
 * browser). For TypeScript type checking, `import type` is fine.
 *
 * @namespace ui5.misc.util.gridvis
 * @since 0.1.0
 */
type DropAction = "Move" | "Swap" | "Nest" | "Unnest" | "Blocked";

export default DropAction;
