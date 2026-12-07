import JSONModel from "sap/ui/model/json/JSONModel";
import { stripLeadingZeros } from "ui5/misc/util/scanner/parsers";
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

function setup(sandbox: sinon.SinonSandbox, scanner: object = {}) {
	const controller = new ScannerGs1(CONTROLLER_NAME);
	const result = new JSONModel({});
	const viewState = new JSONModel({ submitCount: 0 });
	sandbox.stub(controller, "getView").returns({
		getModel: (name: string) => (name === "result" ? result : viewState),
	} as never);
	sandbox.stub(controller, "byId").returns(scanner as never);
	return { controller, result, viewState };
}

function submit(controller: ScannerGs1, rawValue: string, value = rawValue): void {
	controller.onSubmit({
		getParameter: (name: string) => (name === "rawValue" ? rawValue : value),
	} as unknown as ScannerInput$SubmitEvent);
}

QUnit.module("ScannerGs1 - valueState and parser");

QUnit.test(
	"a malformed scan sets the Error value state and a valid scan resets it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, result } = setup(this);

		submit(controller, "ABXYZ");
		assert.strictEqual(result.getProperty("/valueState"), "Error", "Error on parse failure");
		assert.ok(
			(result.getProperty("/valueStateText") as string).length > 0,
			"Message is carried to the input",
		);

		submit(controller, "0109521234543213");
		assert.strictEqual(result.getProperty("/valueState"), "None", "Reset after a good scan");
		controller.destroy();
	},
);

QUnit.test(
	"decoding uses rawValue and keeps value for display when a parser rewrites it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, result } = setup(this);

		submit(controller, "0109521234543213", "9521234543213");

		assert.strictEqual(result.getProperty("/isValid"), true, "Parsed from rawValue");
		assert.strictEqual(result.getProperty("/value"), "9521234543213", "Event value stored");
		assert.strictEqual(result.getProperty("/rawValue"), "0109521234543213", "Raw value stored");
		controller.destroy();
	},
);

QUnit.test(
	"every submit increments the submit counter",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, viewState } = setup(this);

		submit(controller, "0109521234543213");
		submit(controller, "0109521234543213");

		assert.strictEqual(viewState.getProperty("/submitCount"), 2, "Counted");
		controller.destroy();
	},
);

QUnit.test(
	"the pallet without FNC1 preset decodes to different fields than the compliant pallet",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const scanner = { setValue: () => undefined, getParser: () => null };
		const { controller, result } = setup(this, scanner);

		controller.onPresetPallet();
		const compliant = JSON.stringify(result.getProperty("/fields"));
		controller.onPresetPalletNoFnc1();
		const withoutFnc1 = JSON.stringify(result.getProperty("/fields"));

		assert.notStrictEqual(withoutFnc1, compliant, "Missing separator changes the fields");
		controller.destroy();
	},
);

QUnit.test(
	"only the pallet without FNC1 preset flags the missing separator",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const scanner = { setValue: () => undefined, getParser: () => null };
		const { controller, result } = setup(this, scanner);

		controller.onPresetPalletNoFnc1();
		assert.strictEqual(result.getProperty("/isValid"), true, "mod2 still parses it");
		assert.strictEqual(result.getProperty("/fnc1Missing"), true, "warning raised");

		controller.onPresetPallet();
		assert.strictEqual(result.getProperty("/fnc1Missing"), false, "another preset clears it");

		controller.onPresetPalletNoFnc1();
		submit(controller, "0109521234543213");
		assert.strictEqual(result.getProperty("/fnc1Missing"), false, "a submit clears it");
		controller.destroy();
	},
);

QUnit.test(
	"valueDisplay shows FNC1 as <GS> and leaves value untouched",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, result } = setup(this);
		const raw = `0109521234543213` + `10LOT42${String.fromCharCode(0x1d)}` + `17270101`;

		submit(controller, raw);

		assert.strictEqual(result.getProperty("/value"), raw, "value keeps the FNC1 byte");
		assert.strictEqual(
			result.getProperty("/valueDisplay"),
			"010952123454321310LOT42<GS>17270101",
			"display form is readable",
		);
		controller.destroy();
	},
);

QUnit.module("ScannerGs1 - init and wiring");

QUnit.test(
	"onInit installs an empty result model and the viewState defaults",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new ScannerGs1(CONTROLLER_NAME);
		const models: Record<string, JSONModel> = {};
		this.stub(controller, "getView").returns({
			setModel: (model: JSONModel, name: string) => (models[name] = model),
		} as never);

		controller.onInit();

		assert.strictEqual(models.result?.getProperty("/isValid"), false, "result model installed");
		assert.strictEqual(
			models.result?.getProperty("/valueState"),
			"None",
			"result starts empty",
		);
		assert.strictEqual(
			models.viewState?.getProperty("/clearOnSubmit"),
			true,
			"clears so a second scan does not append to the first",
		);
		assert.strictEqual(models.viewState?.getProperty("/editable"), true, "starts editable");
		assert.strictEqual(models.viewState?.getProperty("/submitCount"), 0, "no submits yet");
		controller.destroy();
	},
);

QUnit.test(
	"onParserChange sets stripLeadingZeros for its key and clears the parser otherwise",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const setParser = this.spy();
		const { controller } = setup(this, { setParser });
		const change = (key: string) =>
			controller.onParserChange({
				getParameter: () => ({ getKey: () => key }),
			} as never);

		change("stripLeadingZeros");
		change("none");

		assert.ok(
			setParser.firstCall.calledWithExactly(stripLeadingZeros),
			"strip parser installed",
		);
		assert.ok(setParser.secondCall.calledWithExactly(null), "parser cleared for other keys");
		controller.destroy();
	},
);

QUnit.test(
	"onOpenScanner navigates to the scanner route",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new ScannerGs1(CONTROLLER_NAME);
		const navTo = this.spy();
		this.stub(controller, "getRouter").returns({ navTo } as never);

		controller.onOpenScanner();

		assert.ok(navTo.calledOnceWithExactly("scanner"), "route name");
		controller.destroy();
	},
);

QUnit.module("ScannerGs1 - presets");

QUnit.test(
	"a preset writes its raw value into the scanner input",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const setValue = this.spy();
		const { controller } = setup(this, { setValue, getParser: () => null });

		controller.onPresetGtin();

		assert.ok(
			setValue.calledOnceWithExactly("0109521234543213"),
			"raw bytes land on the input",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a preset shows the parser output as value, even when it is empty",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const scanner = { setValue: () => undefined, getParser: () => () => "" };
		const { controller, result } = setup(this, scanner);

		controller.onPresetGtin();

		assert.strictEqual(result.getProperty("/value"), "", "empty parser output kept");
		assert.strictEqual(result.getProperty("/rawValue"), "0109521234543213", "raw value kept");
		controller.destroy();
	},
);
