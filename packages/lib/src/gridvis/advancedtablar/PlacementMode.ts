/**
 * How the grid resolves spatial conflicts during swap and rotation.
 *
 * - `Strict`: operations only succeed if the item fits at its exact target
 *   position. No repositioning.
 * - `NearestFit`: if the target is blocked, search for the nearest valid
 *   position by Manhattan distance. Rotation repositioning is capped to a
 *   small radius; swap has no cap.
 *
 * Registered as a UI5 enum in library.ts via DataType.registerEnum(). Access
 * the runtime enum object via the library namespace on `ui5/misc/util/library`.
 * Do not import this file directly at runtime (UI5 treats such imports as
 * deprecated pseudo-module access). For TypeScript type checking, `import type`
 * is fine.
 *
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 */
type PlacementMode = "Strict" | "NearestFit";

export default PlacementMode;
