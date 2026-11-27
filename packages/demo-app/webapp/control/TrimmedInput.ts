// #region doc:scanner-subclass
import ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import ScannerInputRenderer from "ui5/misc/util/scanner/ScannerInputRenderer";

/**
 * Demo-app subclass of `ScannerInput` that overrides `parse()` to trim
 * surrounding whitespace from the scanned value. Illustrates the
 * subclass-hook extension point for domain-named scanner controls.
 *
 * @namespace demo.util.app.control
 */
export default class TrimmedInput extends ScannerInput {
	static readonly renderer = ScannerInputRenderer;

	override parse(rawValue: string): string {
		return rawValue.trim();
	}
}
// #endregion doc:scanner-subclass
