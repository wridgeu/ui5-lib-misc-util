/**
 * Corner-shape variants for `CellGrid`, `BasicCellGrid`, `CompartmentGrid`,
 * and `StackViewBase` (`StackIsoView`, `StackElevationView`, `StackLayerView`)
 * container surfaces and their child cells.
 *
 * `Rounded` (default) applies the active theme's element border-radius
 * (`var(--sapElement_BorderCornerRadius)`) to the container and to each
 * child cell, so the control tracks the theme's corner style automatically.
 *
 * `Sharp` forces zero border-radius on both the container and its cells,
 * giving a hard-edged, industrial look regardless of the active theme.
 * Use `Sharp` for warehousing / EWM UIs that deliberately avoid rounded
 * corners.
 *
 * @namespace ui5.misc.util.spatial
 * @since 0.1.0
 */
type CornerShape = "Rounded" | "Sharp";
export default CornerShape;
