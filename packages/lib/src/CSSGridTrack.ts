/**
 * A type representing a CSS Grid track size value.
 * Valid values include standard CSS Grid track sizes such as "1fr", "auto",
 * "minmax(0, 1fr)", or any CSS length like "5rem".
 *
 * Registered as a UI5 DataType in library.ts via DataType.createType().
 *
 * @namespace ui5.misc.util
 * @since 0.1.0
 */
type CSSGridTrack = string;

export default CSSGridTrack;
