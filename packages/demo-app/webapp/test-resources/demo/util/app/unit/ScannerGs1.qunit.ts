import JSONModel from "sap/ui/model/json/JSONModel";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import ScannerGs1 from "demo/util/app/controller/ScannerGs1.controller";

const CONTROLLER_NAME = "demo.util.app.controller.ScannerGs1";

QUnit.module("ScannerGs1 - submit");

QUnit.test(
	"an empty submit resets the result instead of reporting it valid",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the parser accepts "" without throwing, so Enter on an
		// empty input turned the status green 'valid'.
		const controller = new ScannerGs1(CONTROLLER_NAME);
		const model = new JSONModel({ isValid: true });
		this.stub(controller, "getView").returns({ getModel: () => model } as never);

		controller.onSubmit({ getParameter: () => "" } as unknown as ScannerInput$SubmitEvent);

		assert.strictEqual(model.getProperty("/isValid"), false, "Not valid");
		controller.destroy();
	},
);
