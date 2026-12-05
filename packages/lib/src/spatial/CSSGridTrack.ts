/**
 * A CSS Grid track sizing value (e.g. `"1fr"`, `"5rem"`, `"auto"`, `"minmax(4rem, 1fr)"`).
 *
 * Registered as a UI5 DataType extending `string` in `library.ts` via
 * `DataType.createType()`, replacing `sap.ui.layout.cssgrid.CSSGridTrack` so
 * `ui5.misc.util` does not pull `sap.ui.layout` eagerly.
 *
 * @namespace ui5.misc.util.spatial
 * @since 0.1.0
 */
type CSSGridTrack = string;
export default CSSGridTrack;
