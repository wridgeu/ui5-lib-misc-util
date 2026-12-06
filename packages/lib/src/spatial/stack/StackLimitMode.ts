/**
 * Reference basis for `maxHeight` and `maxWeight` limits on `spatial/stack` views.
 * Shared by both `maxHeightMode` and `maxWeightMode` so both limits use the same
 * `"Load"` (cargo only) vs. `"Total"` (carrier tare + cargo) distinction.
 *
 * - `Load`: Limit applies to the cargo only, excluding the carrier tare
 *   (height measured from the deck top `z = 0`; net cargo weight).
 * - `Total`: Limit applies to the complete handling unit including the carrier
 *   tare (height measured from the floor `z = -baseHeight`; gross weight = tare + net).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
type StackLimitMode = "Load" | "Total";
export default StackLimitMode;
