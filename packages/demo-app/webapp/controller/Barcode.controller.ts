import bwipjs from "bwip-js/browser";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import encodeXML from "sap/base/security/encodeXML";
import type Button from "sap/m/Button";
import MessageToast from "sap/m/MessageToast";
import type Event from "sap/ui/base/Event";
import { InvisibleMessageMode, ValueState } from "sap/ui/core/library";
import File from "sap/ui/core/util/File";
import JSONModel from "sap/ui/model/json/JSONModel";
import Barcode, {
	type Barcode$ErrorEvent,
	type Barcode$RenderedEvent,
} from "ui5/misc/util/barcode/Barcode";
import type { BarcodeRenderRequest } from "ui5/misc/util/barcode/BarcodeEncoder";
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

type ShippingLabelFormat = "4x6" | "A6";

interface ShippingLabelData {
	format: ShippingLabelFormat;
	shipFrom: string;
	shipTo: string;
	sscc: string;
	ssccError: string;
	material: string;
	batch: string;
	weight: string;
	handling: string;
	exportStatus: string;
	exportState: ValueState;
}

interface ShippingLabelCaptions {
	shipFrom: string;
	shipTo: string;
	material: string;
	batch: string;
	weight: string;
	sscc: string;
	formatBadge: string;
	htmlTitle: string;
	htmlBarcodeAlt: string;
}

interface ExportedShippingLabel {
	html: string;
	filename: string;
	formatLabel: string;
	sizeKb: number;
	bundle: ResourceBundle;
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
	label: ShippingLabelData;
	showcaseItems: ShowcaseItem[];
}

type ShippingLabelPreset = Pick<
	ShippingLabelData,
	"format" | "shipFrom" | "shipTo" | "sscc" | "material" | "batch" | "weight" | "handling"
>;

const SHIPPING_LABEL_PRESETS: Readonly<Record<string, ShippingLabelPreset>> = {
	pallet: {
		format: "4x6",
		shipFrom: "DC Frankfurt South · Plant 1010",
		shipTo: "Acme Logistics GmbH · Dock 04, 80331 Munich",
		sscc: "(00)006141411234567890",
		material: "MAT-4711 · Hydraulic Valve",
		batch: "LOT-2026-42",
		weight: "42.5 KG",
		handling: "FRAGILE · THIS SIDE UP",
	},
	parcel: {
		format: "A6",
		shipFrom: "Hub Hamburg North · Gate 12",
		shipTo: "Nordic Parts AB · Bay 07, 41104 Gothenburg",
		sscc: "(00)340123450000098762",
		material: "MAT-8820 · Sensor Kit (×12)",
		batch: "LOT-2026-88",
		weight: "6.8 KG",
		handling: "PRIORITY EXPRESS · KEEP DRY",
	},
};

const VALID_IMAGE_DATA_URL = /^data:image\/(?:png|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

function createShippingLabelData(preset: ShippingLabelPreset): ShippingLabelData {
	return {
		...preset,
		ssccError: "",
		exportStatus: "",
		exportState: ValueState.None,
	};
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
	private _isExportingLabel = false;

	public override onInit(): void {
		this._generator = new BarcodeGenerator({
			encoders: [new DemoCode39Encoder(), new BwipJsEncoder({ bwipjs })],
		});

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
			label: createShippingLabelData(SHIPPING_LABEL_PRESETS.pallet),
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
			encoderId === DemoCode39Encoder.ID ? ValueState.Information : ValueState.Success,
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
		try {
			const dataUrl = await this._generator.toDataURL(this._buildExportRequest());
			this._viewModel.setProperty("/dataUrl", dataUrl);
		} catch (err) {
			MessageToast.show(err instanceof Error ? err.message : String(err));
		}
	}

	public async onDownloadSvg(): Promise<void> {
		const request = this._buildExportRequest();
		try {
			const svg = await this._generator.toSVG(request);
			File.save(svg, request.symbology.toLowerCase(), "svg", "image/svg+xml", "utf-8");
		} catch (err) {
			MessageToast.show(err instanceof Error ? err.message : String(err));
		}
	}

	public onLabelFormatChange(): void {
		this._setLabelExportStatus("", ValueState.None);
	}

	public onLabelFieldLiveChange(): void {
		this._setLabelExportStatus("", ValueState.None);
	}

	public onLabelSsccLiveChange(): void {
		this._setLabelExportStatus("", ValueState.None);
		this._viewModel.setProperty("/label/ssccError", "");
	}

	public onShippingLabelBarcodeRendered(): void {
		this._viewModel.setProperty("/label/ssccError", "");
	}

	public onShippingLabelBarcodeError(event: Barcode$ErrorEvent): void {
		const message = event.getParameter("message") ?? "Invalid SSCC-18 value";
		this._viewModel.setProperty("/label/ssccError", message);
		this.announce(message, InvisibleMessageMode.Assertive);
	}

	public async onApplyLabelPreset(event: Event): Promise<void> {
		const presetKey = (event.getSource() as Button).data("preset") as string | null;
		const preset = presetKey ? SHIPPING_LABEL_PRESETS[presetKey] : undefined;
		if (!preset) return;
		this._viewModel.setProperty("/label", createShippingLabelData(preset));
		const bundle = await this.getResourceBundle();
		if (this.getView()?.isDestroyed()) return;
		const formatLabel = this._getFormatLabel(bundle, preset.format);
		this.announce(
			bundle.getText("barcode.labelPresetApplied", [formatLabel]) ?? "",
			InvisibleMessageMode.Polite,
		);
	}

	// #region doc:barcode-shipping-label-print
	public async onPrintShippingLabel(): Promise<void> {
		if (this._isExportingLabel) return;
		// Open synchronously during user gesture so popup blockers do not reject it after await.
		const printWindow = window.open("", "_blank");
		if (!printWindow) {
			await this._reportPopupBlocked();
			return;
		}
		printWindow.opener = null;

		this._isExportingLabel = true;
		try {
			const exported = await this._exportShippingLabelHtml();
			if (!exported || !(await this._writeAndPrintHtml(printWindow, exported.html))) {
				if (!printWindow.closed) printWindow.close();
				return;
			}
			if (this.getView()?.isDestroyed()) return;
			this._reportLabelStatus(
				exported.bundle.getText("barcode.labelPrintReady", [
					exported.formatLabel,
					String(exported.sizeKb),
				]) ?? "",
				ValueState.Success,
			);
		} catch (err) {
			if (!printWindow.closed) printWindow.close();
			this._reportLabelError(err);
		} finally {
			this._isExportingLabel = false;
		}
	}

	public async onExportLabelHtml(): Promise<void> {
		if (this._isExportingLabel) return;
		this._isExportingLabel = true;
		try {
			const exported = await this._exportShippingLabelHtml();
			if (!exported) return;

			File.save(exported.html, exported.filename, "html", "text/html", "utf-8");
			this._reportLabelStatus(
				exported.bundle.getText("barcode.labelExportReady", [
					exported.formatLabel,
					String(exported.sizeKb),
				]) ?? "",
				ValueState.Success,
			);
		} finally {
			this._isExportingLabel = false;
		}
	}

	private async _exportShippingLabelHtml(): Promise<ExportedShippingLabel | null> {
		const barcode = this.byId("shippingLabelBarcode") as Barcode | undefined;
		if (!barcode || barcode.isDestroyed()) return null;

		const label: ShippingLabelData = {
			...(this._viewModel.getProperty("/label") as ShippingLabelData),
		};
		try {
			const [barcodeDataUrl, bundle] = await Promise.all([
				barcode.exportDataURL({ mimeType: "image/png" }),
				this.getResourceBundle(),
			]);
			if (this.getView()?.isDestroyed() || barcode.isDestroyed()) return null;
			if (!VALID_IMAGE_DATA_URL.test(barcodeDataUrl)) {
				throw new Error(bundle.getText("barcode.labelExportInvalidUrl") ?? "");
			}

			const formatLabel = this._getFormatLabel(bundle, label.format);
			const html = this._buildShippingLabelHtml(
				label,
				barcodeDataUrl,
				this._readLabelCaptions(bundle, label, formatLabel),
			);
			const sizeKb = Math.max(1, Math.round((barcodeDataUrl.length * 0.75) / 1024));
			const safeSscc = label.sscc.replaceAll(/[^0-9A-Za-z_-]/g, "") || "shipping-label";
			return {
				html,
				filename: `label-${safeSscc}`,
				formatLabel,
				sizeKb,
				bundle,
			};
		} catch (err) {
			if (!this.getView()?.isDestroyed()) {
				const message = err instanceof Error ? err.message : String(err);
				this._reportLabelStatus(message, ValueState.Error, {
					toast: true,
					assertive: true,
				});
			}
			return null;
		}
	}
	// #endregion doc:barcode-shipping-label-print

	private async _reportPopupBlocked(): Promise<void> {
		const bundle = await this.getResourceBundle();
		if (this.getView()?.isDestroyed()) return;
		this._reportLabelStatus(
			bundle.getText("barcode.labelPrintBlocked") ?? "",
			ValueState.Warning,
			{ toast: true, assertive: true },
		);
	}

	private _reportLabelError(err: unknown): void {
		if (this.getView()?.isDestroyed()) return;
		const message = err instanceof Error ? err.message : String(err);
		this._reportLabelStatus(message, ValueState.Error, { toast: true, assertive: true });
	}

	private _getFormatLabel(bundle: ResourceBundle, format: ShippingLabelFormat): string {
		const key = format === "A6" ? "barcode.labelFormatA6" : "barcode.labelFormat4x6";
		return bundle.getText(key) ?? (format === "A6" ? "A6" : "4×6 in");
	}

	private async _writeAndPrintHtml(printWindow: Window, html: string): Promise<boolean> {
		if (printWindow.closed) return false;
		const parsed = new DOMParser().parseFromString(html, "text/html");
		printWindow.document.replaceChild(
			printWindow.document.importNode(parsed.documentElement, true),
			printWindow.document.documentElement,
		);
		const img = printWindow.document.querySelector("img");
		if (img && !img.complete) {
			await img.decode().catch(() => undefined);
		}
		if (printWindow.closed) return false;
		printWindow.focus();
		printWindow.print();
		return true;
	}

	private _reportLabelStatus(
		message: string,
		state: ValueState,
		opts?: { toast?: boolean; assertive?: boolean },
	): void {
		this._setLabelExportStatus(message, state);
		if (opts?.toast) MessageToast.show(message);
		this.announce(
			message,
			opts?.assertive ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
		);
	}

	private _readLabelCaptions(
		bundle: ResourceBundle,
		label: ShippingLabelData,
		formatBadge: string,
	): ShippingLabelCaptions {
		return {
			shipFrom: bundle.getText("barcode.labelCaptionShipFrom") ?? "SHIP FROM",
			shipTo: bundle.getText("barcode.labelCaptionShipTo") ?? "SHIP TO",
			material: bundle.getText("barcode.labelCaptionMaterial") ?? "MATERIAL",
			batch: bundle.getText("barcode.labelCaptionBatch") ?? "BATCH",
			weight: bundle.getText("barcode.labelCaptionWeight") ?? "GROSS WT",
			sscc: bundle.getText("barcode.labelCaptionSscc") ?? "SSCC (00)",
			formatBadge,
			htmlTitle: bundle.getText("barcode.labelHtmlTitle", [label.sscc]) ?? label.sscc,
			htmlBarcodeAlt:
				bundle.getText("barcode.labelHtmlBarcodeAlt", [label.sscc]) ?? label.sscc,
		};
	}

	private _setLabelExportStatus(message: string, state: ValueState): void {
		this._viewModel.setProperty("/label/exportStatus", message);
		this._viewModel.setProperty("/label/exportState", state);
	}

	private _buildShippingLabelHtml(
		label: ShippingLabelData,
		barcodeDataUrl: string,
		captions: ShippingLabelCaptions,
	): string {
		const isA6 = label.format === "A6";
		const pageSize = isA6 ? "105mm 148mm" : "4in 6in";
		const labelMinHeight = isA6 ? "calc(148mm - 12mm)" : "calc(6in - 12mm)";
		const handlingBlock = label.handling.trim()
			? `<div class="handling">${encodeXML(label.handling)}</div>`
			: "";
		return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${encodeXML(captions.htmlTitle)}</title>
<style>
@page { size: ${pageSize}; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; padding: 6mm; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
.label { display: flex; flex-direction: column; min-height: ${labelMinHeight}; border: 2px solid #111; padding: 4mm; break-inside: avoid; }
.section { border-bottom: 1px solid #111; padding-bottom: 3mm; margin-bottom: 3mm; }
.row { display: flex; justify-content: space-between; gap: 4mm; }
.meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2.5mm 4mm; }
.meta > :first-child { grid-column: 1 / -1; }
.caption { font-size: 8pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #444; margin-bottom: 1mm; }
.strong { font-weight: 700; font-size: 11pt; }
.badge { border: 1px solid #111; padding: 1mm 2mm; font-size: 8pt; font-weight: 700; text-transform: uppercase; white-space: nowrap; align-self: flex-start; }
.handling { background: #111; color: #fff; border: 2px solid #111; text-align: center; font-weight: 700; padding: 2mm; margin-bottom: 3mm; letter-spacing: 0.05em; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.barcode { margin-top: auto; padding-top: 3mm; text-align: center; }
.barcode img { max-width: 100%; height: auto; display: block; margin: 0 auto; }
</style>
</head>
<body>
<div class="label">
  <div class="section row">
    <div><div class="caption">${encodeXML(captions.shipFrom)}</div><div>${encodeXML(label.shipFrom)}</div></div>
    <div class="badge">${encodeXML(captions.formatBadge)}</div>
  </div>
  <div class="section">
    <div class="caption">${encodeXML(captions.shipTo)}</div>
    <div class="strong">${encodeXML(label.shipTo)}</div>
  </div>
  <div class="section meta">
    <div><div class="caption">${encodeXML(captions.material)}</div><div class="strong">${encodeXML(label.material)}</div></div>
    <div><div class="caption">${encodeXML(captions.batch)}</div><div>${encodeXML(label.batch)}</div></div>
    <div><div class="caption">${encodeXML(captions.weight)}</div><div class="strong">${encodeXML(label.weight)}</div></div>
  </div>
  ${handlingBlock}
  <div class="barcode">
    <div class="caption">${encodeXML(captions.sscc)}</div>
    <img src="${barcodeDataUrl}" alt="${encodeXML(captions.htmlBarcodeAlt)}" />
  </div>
</div>
</body>
</html>`;
	}

	private _buildExportRequest(): BarcodeRenderRequest {
		return {
			value: this._viewModel.getProperty("/value") as string,
			symbology: this._viewModel.getProperty("/symbology") as BarcodeSymbology,
			showText: this._viewModel.getProperty("/showText") as boolean,
			rotation: this._viewModel.getProperty("/rotation") as BarcodeRotation,
			foregroundColor: "#000000",
			backgroundColor: "#ffffff",
		};
	}
}
