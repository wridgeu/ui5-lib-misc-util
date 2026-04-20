/**
 * Valid rotation values for the AdvancedTablar grid (degrees).
 *
 * Registered as a UI5 DataType extending int in library.ts via DataType.createType().
 *
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 */
enum Rotation {
	None = 0,
	Quarter = 90,
	Half = 180,
	ThreeQuarter = 270,
}

export default Rotation;
