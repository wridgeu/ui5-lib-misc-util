// @ts-expect-error: no types shipped by gs1-barcode-parser-mod2
import { parseBarcode } from "gs1-barcode-parser-mod2";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import BaseController from "./BaseController";

const FNC1 = String.fromCharCode(0x1d);

interface ParsedItem {
	ai: string;
	dataTitle: string;
	data: string | number | Date;
}

interface ResultState {
	rawValue: string;
	rawValueDisplay: string;
	codeName: string;
	isValid: boolean;
	errorMessage: string;
	fields: ParsedItem[];
}

const EMPTY_RESULT: ResultState = {
	rawValue: "",
	rawValueDisplay: "",
	codeName: "",
	isValid: false,
	errorMessage: "",
	fields: [],
};

/**
 * Demo controller wiring `ScannerInput` into a GS1 application-identifier
 * parser ([gs1-barcode-parser-mod2](https://www.npmjs.com/package/gs1-barcode-parser-mod2)).
 * Plain JavaScript, ~5 KB, MIT-licensed; consumed via the canonical UI5
 * pattern (`import` from npm, no vendoring, no tooling adjustments).
 *
 * The wiring contract stays the same regardless of parser choice: the
 * control fires `submit`, the handler decodes, the view binds against
 * the result model. The library-side `ScannerInput` knows nothing about
 * GS1.
 *
 * @namespace demo.util.app.controller
 */
export default class ScannerGs1 extends BaseController {
	public onInit(): void {
		this.getView()!.setModel(new TypedJSONModel<ResultState>({ ...EMPTY_RESULT }), "result");
	}

	public onSubmit(event: ScannerInput$SubmitEvent): void {
		this._decode(event.getParameter("rawValue") ?? "");
	}

	public onPresetGtin(): void {
		this._runPreset("0109521234543213");
	}

	public onPresetPallet(): void {
		// (00) SSCC + (01) GTIN + (11) prod date + (10) batch + FNC1 + (17) use-by.
		// Check digits computed for SSCC `10614141123456789` and the canonical
		// GTIN-14 example `09521234543213`.
		this._runPreset(
			`00106141411234567897` +
				`0109521234543213` +
				`11260101` +
				`10LOT42${FNC1}` +
				`17270101`,
		);
	}

	public onPresetBatchSerial(): void {
		this._runPreset(`0109521234543213` + `10BATCH-9${FNC1}` + `21SER-007`);
	}

	public onPresetAimGs1128(): void {
		// `]C1` is the AIM symbology identifier for GS1-128 with FNC1 in the
		// first symbol position. Scanners configured to emit AIM identifiers
		// prepend it; mod2 reads it into `parsed.codeName` (here "GS1-128").
		this._runPreset(`]C1` + `0109521234543213` + `10LOT42${FNC1}` + `17270101`);
	}

	public onPresetMalformed(): void {
		// Input doesn't begin with a digit AI prefix.
		this._runPreset("ABXYZ");
	}

	public onClearResult(): void {
		const scanner = this.byId("gs1Scanner") as ScannerInput;
		scanner.setValue("");
		const model = this.getView()!.getModel("result") as TypedJSONModel<ResultState>;
		model.setData({ ...EMPTY_RESULT });
	}

	private _runPreset(rawValue: string): void {
		// Mirrors a real scan: setValue lands the bytes (FNC1 included) on the
		// underlying <input>, then the parser runs against that same value.
		// InputBase.setValue writes via updateDomValue without character
		// sanitisation; FNC1 (0x1D) survives end-to-end.
		(this.byId("gs1Scanner") as ScannerInput).setValue(rawValue);
		this._decode(rawValue);
	}

	private _decode(rawValue: string): void {
		const model = this.getView()!.getModel("result") as TypedJSONModel<ResultState>;
		if (rawValue === "") {
			model.setData({ ...EMPTY_RESULT });
			return;
		}
		const state: ResultState = {
			...EMPTY_RESULT,
			rawValue,
			rawValueDisplay: rawValue.replaceAll(FNC1, "<GS>"),
		};
		try {
			const parsed = parseBarcode(rawValue);
			state.isValid = true;
			state.codeName = parsed.codeName ?? "";
			state.fields = parsed.parsedCodeItems as ParsedItem[];
		} catch (err: unknown) {
			// mod2 throws short string codes ("invalid year in date", ...).
			state.isValid = false;
			state.errorMessage = err instanceof Error ? err.message : String(err);
		}
		model.setData(state);
	}
}
