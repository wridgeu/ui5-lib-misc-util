/**
 * The outcome a drag gesture resolves to on AdvancedTablar/Tablar, surfaced
 * as the `action` parameter of `dropRequested` and `drop`.
 *
 * `"swap"` is only reachable with `dropSwapEnabled` set; `"blocked"` covers an
 * occupied target, a locked occupant and a `dropFilter` veto alike. The drop
 * indicator paints `"move"` through its `--valid` class, so the CSS suffix and
 * the value deliberately differ.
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
