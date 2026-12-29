import MessageToast from "sap/m/MessageToast";
import type JSONModel from "sap/ui/model/json/JSONModel";
import { ValueState } from "sap/ui/core/library";
import BarcodeError from "ui5/misc/util/barcode/BarcodeError";
import BarcodeController from "demo/util/app/controller/Barcode.controller";
import DemoCode39Encoder from "demo/util/app/util/DemoCode39Encoder";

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

QUnit.test(
	"an older export cannot overwrite the latest output or report after exit",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, model } = createController();
		const generator = (
			controller as unknown as { _generator: { toDataURL(): Promise<string> } }
		)._generator;
		const first = Promise.withResolvers<string>();
		const third = Promise.withResolvers<string>();
		this.stub(generator, "toDataURL")
			.onFirstCall()
			.returns(first.promise)
			.onSecondCall()
			.resolves("new")
			.onThirdCall()
			.returns(third.promise);
		const toast = this.stub(MessageToast, "show");
		const older = controller.onGenerateDataUrl();
		await controller.onGenerateDataUrl();
		first.resolve("old");
		await older;
		assert.strictEqual(model.getProperty("/dataUrl"), "new");
		const pending = controller.onGenerateDataUrl();
		controller.onExit();
		third.reject(new Error("destroyed"));
		await pending;
		assert.strictEqual(toast.callCount, 0);
		controller.destroy();
	},
);

for (const exitDuringDecode of [false, true]) {
	QUnit.test(
		exitDuringDecode
			? "exiting during label decode closes the window without printing"
			: "a decoded label prints once",
		async function (this: sinon.SinonSandbox, assert) {
			const { controller } = createController();
			let exited = false;
			this.stub(controller, "getView").returns({ isDestroyed: () => exited } as never);
			this.stub(
				controller as unknown as { _exportShippingLabelHtml(): Promise<object> },
				"_exportShippingLabelHtml",
			).resolves({ html: "<img>", bundle: { getText: () => "ready" } });
			const status = this.stub(
				controller as unknown as { _reportLabelStatus(): void },
				"_reportLabelStatus",
			);
			const decoded = Promise.withResolvers<void>();
			const decode = this.stub().returns(decoded.promise);
			const popup = {
				focus: this.spy(),
				print: this.spy(),
				close: this.spy(),
				document: {
					importNode: this.stub(),
					replaceChild: this.stub(),
					querySelector: () => ({ complete: false, decode }),
				},
			};
			this.stub(window, "open").returns(popup as unknown as Window);
			const pending = controller.onPrintShippingLabel();
			await Promise.resolve();
			assert.ok(decode.calledOnce, "Image decode is pending");
			if (exitDuringDecode) {
				controller.onExit();
				exited = true;
			}
			decoded.resolve();
			await pending;
			assert.strictEqual(popup.close.calledOnce, exitDuringDecode);
			assert.strictEqual(popup.focus.calledOnce, !exitDuringDecode);
			assert.strictEqual(popup.print.calledOnce, !exitDuringDecode);
			assert.strictEqual(status.calledOnce, !exitDuringDecode);
			if (!exited) controller.onExit();
			controller.destroy();
		},
	);
}

QUnit.test(
	"editing a value invalidates an export in progress",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, model } = createController();
		const generator = (
			controller as unknown as { _generator: { toDataURL(): Promise<string> } }
		)._generator;
		this.stub(generator, "toDataURL").resolves("stale");
		const pending = controller.onGenerateDataUrl();
		controller.onClearValue();
		await pending;
		assert.strictEqual(model.getProperty("/dataUrl"), "");
		controller.onExit();
		controller.destroy();
	},
);

QUnit.test("initializes with GS1_128 sample and updates value on symbology change", (assert) => {
	const { controller, model } = createController();
	try {
		assert.strictEqual(model.getProperty("/symbology"), "GS1_128", "starts on GS1_128");
		assert.ok(String(model.getProperty("/value")).includes("(00)"), "starts with GS1 sample");

		model.setProperty("/symbology", "EAN13");
		controller.onSymbologyChange();
		assert.strictEqual(
			model.getProperty("/value"),
			"4006381333931",
			"switches to EAN13 sample",
		);

		model.setProperty("/rotationKey", "90");
		controller.onRotationChange();
		assert.strictEqual(
			model.getProperty("/rotation"),
			90,
			"parses rotation key to numeric enum",
		);

		model.setProperty("/symbology", "DemoBinTag");
		controller.onSymbologyChange();
		assert.strictEqual(
			model.getProperty("/value"),
			"A01-02-03",
			"switches to DemoBinTag sample",
		);

		controller.onClearValue();
		assert.strictEqual(model.getProperty("/value"), "", "clears value");
		assert.strictEqual(
			model.getProperty("/statusState"),
			ValueState.None,
			"resets statusState",
		);
	} finally {
		controller.onExit();
	}
});

QUnit.test(
	"DemoCode39Encoder renders Code39 and DemoBinTag and rejects unsupported characters",
	async (assert) => {
		const encoder = new DemoCode39Encoder();
		assert.strictEqual(encoder.supports("Code39"), true, "supports Code39");
		assert.strictEqual(encoder.supports("DemoBinTag"), true, "supports DemoBinTag");
		assert.strictEqual(encoder.supports("QR"), false, "does not claim QR");

		const code39Svg = await encoder.toSVG({ value: "bin-01", symbology: "Code39" });
		assert.ok(code39Svg.includes("<svg") && code39Svg.includes("BIN-01"), "encodes Code39 SVG");

		const binTagSvg = await encoder.toSVG({ value: "A01-02-03", symbology: "DemoBinTag" });
		assert.ok(binTagSvg.includes("BIN TAG"), "adds BIN TAG header for DemoBinTag");

		try {
			await encoder.toSVG({ value: "INVALID@CHAR", symbology: "Code39" });
			assert.ok(false, "expected BarcodeError for unsupported Code 39 character");
		} catch (err) {
			assert.ok(
				err instanceof BarcodeError && err.code === "ENCODING_FAILED",
				"throws ENCODING_FAILED",
			);
		}
	},
);
