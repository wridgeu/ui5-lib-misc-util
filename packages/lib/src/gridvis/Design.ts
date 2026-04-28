/**
 * Visual-design variants for the AdvancedTablar/Tablar container surface.
 *
 * The coloured variants (`Grey`, `Blue`, `Red`) are deliberately
 * brand-coded industrial hues, chosen to evoke warehouse fixtures,
 * and do NOT track the active UI5 theme. The `White` variant is
 * fully theme-responsive (uses `var(--sapGroup_ContentBackground)` /
 * `var(--sapGroup_ContentBorderColor)`). `None` leaves the container
 * completely transparent and borderless.
 *
 * Consumers can always override any variant's background / border via
 * the `--ui5MiscUtilAdvancedTablar-background` / `-borderColor` custom
 * properties (or their Tablar equivalents). The custom props
 * win over every built-in variant.
 *
 * @namespace ui5.misc.util.gridvis
 * @since 0.1.0
 */
type Design = "Grey" | "Blue" | "Red" | "White" | "None";
export default Design;
