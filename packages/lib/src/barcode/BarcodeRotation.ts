/**
 * Valid rotation angles (in clockwise degrees) for `Barcode` rendering.
 *
 * Registered as a UI5 `DataType` extending `int` in `library.ts` via
 * `DataType.createType()`. Access the runtime constants via `BarcodeRotation`
 * on `ui5/misc/util/library`. Do not import this file directly at runtime;
 * use `import type` for TypeScript type checking.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
type BarcodeRotation = 0 | 90 | 180 | 270;

export default BarcodeRotation;
