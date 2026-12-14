import encodeXML from "sap/base/security/encodeXML";
import { ValueState } from "sap/ui/core/library";
export type ShippingLabelFormat = "4x6" | "A6";

export interface ShippingLabelData {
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

export interface ShippingLabelCaptions {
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

type ShippingLabelPreset = Pick<
	ShippingLabelData,
	"format" | "shipFrom" | "shipTo" | "sscc" | "material" | "batch" | "weight" | "handling"
>;

export const SHIPPING_LABEL_PRESETS: Readonly<Record<string, ShippingLabelPreset>> = {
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

export const VALID_IMAGE_DATA_URL = /^data:image\/(?:png|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

export function createShippingLabelData(preset: ShippingLabelPreset): ShippingLabelData {
	return {
		...preset,
		ssccError: "",
		exportStatus: "",
		exportState: ValueState.None,
	};
}

export function buildShippingLabelHtml(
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
