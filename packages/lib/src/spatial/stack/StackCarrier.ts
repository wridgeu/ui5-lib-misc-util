/**
 * Load carrier drawn beneath (and, for walled carriers, around) the stacked items.
 *
 * - `Pallet`: Industrial pallet base with deckboards and support blocks/stringers.
 * - `Platform`: Solid flat base slab.
 * - `None`: No carrier chrome beneath `z = 0` (footprint outline only).
 *
 * Additional carriers (roll cages, mesh boxes, ULDs, ...) can be registered at
 * runtime via `registerStackCarrier` in `ui5/misc/util/spatial/stack/StackCarrierRegistry`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
type StackCarrier = "Pallet" | "Platform" | "None" | (string & {});
export default StackCarrier;
