import bwipjs from "bwip-js/browser";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import MessageToast from "sap/m/MessageToast";
import VBox from "sap/m/VBox";
import type Event from "sap/ui/base/Event";
import { ValueState } from "sap/ui/core/library";
import JSONModel from "sap/ui/model/json/JSONModel";
import Barcode, {
	type Barcode$ErrorEvent,
	type Barcode$RenderedEvent,
} from "ui5/misc/util/barcode/Barcode";
import type BarcodeEmptyBehavior from "ui5/misc/util/barcode/BarcodeEmptyBehavior";
import BarcodeGenerator from "ui5/misc/util/barcode/BarcodeGenerator";
import BwipJsEncoder from "ui5/misc/util/barcode/BwipJsEncoder";
import type BarcodeRotation from "ui5/misc/util/barcode/BarcodeRotation";
import type BarcodeSymbology from "ui5/misc/util/barcode/BarcodeSymbology";
import BaseController from "./BaseController";

interface BarcodeViewData {
	value: string;
	symbology: BarcodeSymbology;
	showText: boolean;
	preserveLightSurface: boolean;
	rotation: BarcodeRotation;
	rotationKey: string;
	emptyBehavior: BarcodeEmptyBehavior;
	statusText: string;
	statusState: ValueState;
	dataUrl: string;
}

const DEFAULT_SAMPLE_BY_SYMBOLOGY: Readonly<Record<string, string>> = {
	Code128: "HU-000184920",
	GS1_128: "(00)123456789012345675(10)LOT42",
	QR: "BIN-A01-02-03",
	DataMatrix: "MAT-4711-SER-0091",
	GS1_DataMatrix: "(01)09501101530003(17)261231(10)BATCH09",
	EAN13: "4006381333931",
	SSCC18: "(00)006141411234567890",
	Code39: "BIN-01-A",
	ITF14: "00012345600012",
	PDF417: "SHIP-900123|DOCK-04|WT-420KG",
	Aztec: "GATE-04-LOAD-77",
};

/**
 * Interactive playground for `ui5.misc.util.barcode.Barcode` and headless
 * `BarcodeGenerator` exports.
 *
 * @namespace demo.util.app.controller
 */
export default class BarcodeController extends BaseController {
	private _viewModel!: JSONModel;
	private _generator!: BarcodeGenerator;
	private _zoomDialog: Dialog | null = null;

	public override onInit(): void {
		this._generator = new BarcodeGenerator({
			encoders: [new BwipJsEncoder({ bwipjs })],
		});
		const liveBarcode = this.byId("liveBarcode") as Barcode | undefined;
		liveBarcode?.setGenerator(this._generator);
		const initial: BarcodeViewData = {
			value: DEFAULT_SAMPLE_BY_SYMBOLOGY.GS1_128,
			symbology: "GS1_128",
			showText: true,
			preserveLightSurface: true,
			rotation: 0 as BarcodeRotation,
			rotationKey: "0",
			emptyBehavior: "Placeholder",
			statusText: "",
			statusState: ValueState.None,
			dataUrl: "",
		};
		this._viewModel = new JSONModel(initial);
		this.getView()?.setModel(this._viewModel, "view");
	}

	public override onExit(): void {
		this._zoomDialog?.destroy();
		this._zoomDialog = null;
		this._generator?.destroy();
	}

	public onSymbologyChange(): void {
		const symbology = this._viewModel.getProperty("/symbology") as string;
		const sample = DEFAULT_SAMPLE_BY_SYMBOLOGY[symbology];
		if (sample) {
			this._viewModel.setProperty("/value", sample);
		}
		this._viewModel.setProperty("/dataUrl", "");
	}

	public onRotationChange(): void {
		const key = Number(this._viewModel.getProperty("/rotationKey")) as BarcodeRotation;
		this._viewModel.setProperty("/rotation", key);
	}

	public onApplySample(event: Event): void {
		const src = event.getSource() as Button;
		const symbology = src.data("symbology") as BarcodeSymbology | null;
		const value = src.data("value") as string | null;
		if (symbology) this._viewModel.setProperty("/symbology", symbology);
		if (value !== null) this._viewModel.setProperty("/value", value);
		this._viewModel.setProperty("/dataUrl", "");
	}

	public onClearValue(): void {
		this._viewModel.setProperty("/value", "");
		this._viewModel.setProperty("/dataUrl", "");
		this._viewModel.setProperty("/statusText", "");
		this._viewModel.setProperty("/statusState", ValueState.None);
	}

	public onBarcodeRendered(event: Barcode$RenderedEvent): void {
		const symbology = event.getParameter("symbology") ?? "";
		this._viewModel.setProperty("/statusText", `Rendered ${symbology}`);
		this._viewModel.setProperty("/statusState", ValueState.Success);
	}

	public onBarcodeError(event: Barcode$ErrorEvent): void {
		const message = event.getParameter("message") ?? "Encoding failed";
		this._viewModel.setProperty("/statusText", message);
		this._viewModel.setProperty("/statusState", ValueState.Error);
	}

	public onBarcodePress(): void {
		const value = this._viewModel.getProperty("/value") as string;
		const symbology = this._viewModel.getProperty("/symbology") as BarcodeSymbology;
		if (!value.trim()) return;

		this._zoomDialog?.destroy();
		this._zoomDialog = new Dialog({
			title: `${symbology} — ${value}`,
			contentWidth: "28rem",
			content: [
				new VBox({
					alignItems: "Center",
					items: [
						new Barcode({
							value,
							symbology,
							width: "24rem",
							height: "14rem",
							showText: true,
							preserveLightSurface: true,
						}).setGenerator(this._generator),
					],
				}).addStyleClass("sapUiSmallMargin"),
			],
			endButton: new Button({
				text: "Close",
				press: () => {
					this._zoomDialog?.close();
				},
			}),
		});
		this._zoomDialog.open();
	}

	public async onGenerateDataUrl(): Promise<void> {
		const value = this._viewModel.getProperty("/value") as string;
		const symbology = this._viewModel.getProperty("/symbology") as BarcodeSymbology;
		try {
			const dataUrl = await this._generator.toDataURL({
				value,
				symbology,
				showText: this._viewModel.getProperty("/showText") as boolean,
				rotation: this._viewModel.getProperty("/rotation") as BarcodeRotation,
				foregroundColor: "#000000",
				backgroundColor: "#ffffff",
			});
			this._viewModel.setProperty("/dataUrl", dataUrl);
		} catch (err) {
			MessageToast.show(err instanceof Error ? err.message : String(err));
		}
	}

	public async onDownloadSvg(): Promise<void> {
		const value = this._viewModel.getProperty("/value") as string;
		const symbology = this._viewModel.getProperty("/symbology") as BarcodeSymbology;
		try {
			const blob = await this._generator.toBlob(
				{ value, symbology, foregroundColor: "#000000", backgroundColor: "#ffffff" },
				{ mimeType: "image/svg+xml" },
			);
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `${symbology.toLowerCase()}.svg`;
			link.click();
			URL.revokeObjectURL(url);
		} catch (err) {
			MessageToast.show(err instanceof Error ? err.message : String(err));
		}
	}
}
