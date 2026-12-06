/**
 * Datum for `maxHeight` and `maxWeight` limits on `spatial/stack` views.
 *
 * - `Load`: Limit applies to the cargo only, excluding the carrier tare
 *   (`z = 0` deck top for height; net cargo weight for weight).
 * - `Total`: Limit applies to the complete handling unit including the carrier
 *   tare (`z = -baseHeight` floor to top for height; gross weight = tare + net
 *   for weight).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
type StackLimitMode = "Load" | "Total";
export default StackLimitMode;
