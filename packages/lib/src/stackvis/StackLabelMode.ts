/**
 * Label rendering policy for items in `stackvis` views.
 *
 * - `Auto`: Renders labels on uncovered faces large enough to fit readable text.
 * - `Always`: Always renders item labels (even on covered or small faces).
 * - `Never`: Suppresses item labels (tooltips and ARIA labels remain intact).
 *
 * @namespace ui5.misc.util.stackvis
 * @since 0.2.0
 */
type StackLabelMode = "Auto" | "Always" | "Never";
export default StackLabelMode;
