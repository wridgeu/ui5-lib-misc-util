/**
 * The outcome a drag-and-drop gesture resolves to on AdvancedTablar/Tablar.
 *
 * `Move` places the dragged item on a free target. `Swap` exchanges it with
 * the occupying item(s), which is only reachable when `dropSwapEnabled` is
 * set. `Blocked` means the target rejected the item, either because it is
 * occupied and swapping is off, because an occupant is locked, or because
 * the consumer's `dropFilter` vetoed the position.
 *
 * Surfaced as the `action` parameter of `dropRequested` and `drop`, and used
 * internally to pick the drop indicator's visual state: the indicator paints
 * `Move` with its `--valid` class, so the CSS suffix and this value
 * deliberately differ.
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
type DropAction = "move" | "swap" | "blocked";

export default DropAction;
