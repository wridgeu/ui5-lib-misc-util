/**
 * Visual style of the load-carrier deck rendered beneath the stacked items.
 *
 * - `Pallet`: Industrial pallet base with deckboards and support blocks/stringers.
 * - `Platform`: Solid flat base slab.
 * - `None`: No carrier chrome beneath `z = 0` (footprint outline only).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
type StackBaseStyle = "Pallet" | "Platform" | "None";
export default StackBaseStyle;
