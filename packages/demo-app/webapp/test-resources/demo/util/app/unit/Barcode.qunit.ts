import type JSONModel from "sap/ui/model/json/JSONModel";
import { ValueState } from "sap/ui/core/library";
import BarcodeController from "demo/util/app/controller/Barcode.controller";

function createController(): { controller: BarcodeController; model: JSONModel } {
	const controller = new BarcodeController("demo.util.app.controller.Barcode");
	let attachedModel: JSONModel | undefined;
	(
		controller as unknown as {
			getView: () => { setModel: (m: JSONModel) => void; byId: () => undefined };
		}
	).getView = () => ({
		setModel(m: JSONModel) {
			attachedModel = m;
		},
		byId: () => undefined,
	});
	controller.onInit();
	return { controller, model: attachedModel! };
}

QUnit.module("demo.util.app.controller.Barcode");

QUnit.test("initializes with GS1_128 sample and updates value on symbology change", (assert) => {
	const { controller, model } = createController();
	try {
		assert.strictEqual(model.getProperty("/symbology"), "GS1_128", "starts on GS1_128");
		assert.ok(String(model.getProperty("/value")).includes("(00)"), "starts with GS1 sample");

		model.setProperty("/symbology", "EAN13");
		controller.onSymbologyChange();
		assert.strictEqual(model.getProperty("/value"), "4006381333931", "switches to EAN13 sample");

		model.setProperty("/rotationKey", "90");
		controller.onRotationChange();
		assert.strictEqual(model.getProperty("/rotation"), 90, "parses rotation key to numeric enum");

		controller.onClearValue();
		assert.strictEqual(model.getProperty("/value"), "", "clears value");
		assert.strictEqual(model.getProperty("/statusState"), ValueState.None, "resets statusState");
	} finally {
		controller.onExit();
	}
});
