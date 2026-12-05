import bwipjs from "bwip-js/browser";
import type Button from "sap/m/Button";
import MessageToast from "sap/m/MessageToast";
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
import DemoCode39Encoder from "../util/DemoCode39Encoder";
import BaseController from "./BaseController";

interface ShowcaseItem {
	label: string;
	symbology: BarcodeSymbology;
	value: string;
	encoderLabel: string;
	encoderState: ValueState;
}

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
	showcaseItems: ShowcaseItem[];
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
	DemoBinTag: "A01-02-03",
	ITF14: "00012345600012",
	PDF417: "SHIP-900123|DOCK-04|WT-420KG",
	Aztec: "GATE-04-LOAD-77",
};

/**
 * Interactive playground for `ui5.misc.util.barcode.Barcode` and headless
 * `BarcodeGenerator` exports, including a multi-encoder routing showcase
 * combining the shipped `BwipJsEncoder` with the demo-only `DemoCode39Encoder`.
 *
 * @namespace demo.util.app.controller
 */
export default class BarcodeController extends BaseController {
	private _viewModel!: JSONModel;
	private _generator!: BarcodeGenerator;

	public override onInit(): void {
		this._generator = new BarcodeGenerator({
			encoders: [new DemoCode39Encoder(), new BwipJsEncoder({ bwipjs })],
		});
		const liveBarcode = this.byId("liveBarcode") as Barcode | undefined;
		liveBarcode?.setGenerator(this._generator);

		const initial: BarcodeViewData = {
			value: DEFAULT_SAMPLE_BY_SYMBOLOGY.GS1_128,
			symbology: "GS1_128",
			showText: true,
			preserveLightSurface: true,
			rotation: 0,
			rotationKey: "0",
			emptyBehavior: "Placeholder",
			statusText: "",
			statusState: ValueState.None,
			dataUrl: "",
			showcaseItems: [
				{
					label: "GS1-128 (Pallet)",
					symbology: "GS1_128",
					value: "(00)123456789012345675(10)LOT42",
					encoderLabel: "Pending",
					encoderState: ValueState.None,
				},
				{
					label: "QR Code (Location)",
					symbology: "QR",
					value: "WH01/A01-02-03",
					encoderLabel: "Pending",
					encoderState: ValueState.None,
				},
				{
					label: "DataMatrix (Serial)",
					symbology: "DataMatrix",
					value: "MAT-4711-SER-0091",
					encoderLabel: "Pending",
					encoderState: ValueState.None,
				},
				{
					label: "Code 39 (Override)",
					symbology: "Code39",
					value: "BIN-01-A",
					encoderLabel: "Pending",
					encoderState: ValueState.None,
				},
				{
					label: "DemoBinTag (Custom)",
					symbology: "DemoBinTag",
					value: "A01-02-03",
					encoderLabel: "Pending",
					encoderState: ValueState.None,
				},
			],
		};
		this._viewModel = new JSONModel(initial);
		this.getView()?.setModel(this._viewModel, "view");
	}

	public override onBeforeRendering(): void {
		const view = this.getView();
		if (!view) return;
		for (const control of view.findAggregatedObjects(true, (obj) => obj instanceof Barcode)) {
			(control as Barcode).setGenerator(this._generator);
		}
	}

	public override onExit(): void {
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

	public onValueLiveChange(): void {
		this._viewModel.setProperty("/dataUrl", "");
		const value = (this._viewModel.getProperty("/value") as string).trim();
		if (!value) {
			this._viewModel.setProperty("/statusText", "");
			this._viewModel.setProperty("/statusState", ValueState.None);
		}
	}

	public onClearValue(): void {
		this._viewModel.setProperty("/value", "");
		this._viewModel.setProperty("/dataUrl", "");
		this._viewModel.setProperty("/statusText", "");
		this._viewModel.setProperty("/statusState", ValueState.None);
	}

	public onBarcodeRendered(event: Barcode$RenderedEvent): void {
		const symbology = event.getParameter("symbology") ?? "";
		const encoderId = event.getParameter("encoderId") ?? "";
		this._viewModel.setProperty("/statusText", `Rendered ${symbology} via ${encoderId}`);
		this._viewModel.setProperty("/statusState", ValueState.Success);
	}

	public onShowcaseRendered(event: Barcode$RenderedEvent): void {
		const src = event.getSource() as Barcode;
		const ctx = src.getBindingContext("view");
		if (!ctx) return;
		const encoderId = event.getParameter("encoderId") ?? "unknown";
		const path = ctx.getPath();
		this._viewModel.setProperty(`${path}/encoderLabel`, `Encoder: ${encoderId}`);
		this._viewModel.setProperty(
			`${path}/encoderState`,
			encoderId === "demo-code39" ? ValueState.Information : ValueState.Success,
		);
	}

	public onShowcaseError(event: Barcode$ErrorEvent): void {
		const src = event.getSource() as Barcode;
		const ctx = src.getBindingContext("view");
		if (!ctx) return;
		const path = ctx.getPath();
		this._viewModel.setProperty(
			`${path}/encoderLabel`,
			event.getParameter("message") ?? "Encoding failed",
		);
		this._viewModel.setProperty(`${path}/encoderState`, ValueState.Error);
	}

	public onBarcodeError(event: Barcode$ErrorEvent): void {
		const message = event.getParameter("message") ?? "Encoding failed";
		this._viewModel.setProperty("/statusText", message);
		this._viewModel.setProperty("/statusState", ValueState.Error);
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
		let url: string | null = null;
		try {
			const blob = await this._generator.toBlob(
				{
					value,
					symbology,
					showText: this._viewModel.getProperty("/showText") as boolean,
					rotation: this._viewModel.getProperty("/rotation") as BarcodeRotation,
					foregroundColor: "#000000",
					backgroundColor: "#ffffff",
				},
				{ mimeType: "image/svg+xml" },
			);
			url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `${symbology.toLowerCase()}.svg`;
			link.click();
		} catch (err) {
			MessageToast.show(err instanceof Error ? err.message : String(err));
		} finally {
			if (url) {
				const revokeTarget = url;
				window.setTimeout(() => {
					URL.revokeObjectURL(revokeTarget);
				}, 1000);
			}
		}
	}
}
