// @ts-expect-error: no types shipped by gs1-barcode-parser-mod2
import { parseBarcode } from "gs1-barcode-parser-mod2";
import type { Select$ChangeEvent } from "sap/m/Select";
import JSONModel from "sap/ui/model/json/JSONModel";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import type {
	ScannerInput$SubmitEvent,
	ScannerInputParser,
} from "ui5/misc/util/scanner/ScannerInput";
import { stripLeadingZeros } from "ui5/misc/util/scanner/parsers";
import BaseController from "./BaseController";

const FNC1 = String.fromCharCode(0x1d);

interface ParsedItem {
	ai: string;
	dataTitle: string;
	data: string | number | Date;
}

interface ResultState {
	value: string;
	rawValue: string;
	rawValueDisplay: string;
	valueDisplay: string;
	/** Set by the no-FNC1 preset: the scan decodes, but the batch swallowed the next AI. */
	fnc1Missing: boolean;
	codeName: string;
	isValid: boolean;
	errorMessage: string;
	valueState: "None" | "Error";
	valueStateText: string;
	fields: ParsedItem[];
}

const EMPTY_RESULT: ResultState = {
	value: "",
	rawValue: "",
	rawValueDisplay: "",
	valueDisplay: "",
	fnc1Missing: false,
	codeName: "",
	isValid: false,
	errorMessage: "",
	valueState: "None",
	valueStateText: "",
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
		const view = this.getView()!;
		view.setModel(new TypedJSONModel<ResultState>({ ...EMPTY_RESULT }), "result");
		view.setModel(
			new JSONModel({
				clearOnSubmit: true,
				debounceMs: 0,
				inputType: "Text",
				editable: true,
				parser: "none",
				submitCount: 0,
			}),
			"viewState",
		);
	}

	public onSubmit(event: ScannerInput$SubmitEvent): void {
		const viewState = this.getView()!.getModel("viewState") as JSONModel;
		viewState.setProperty(
			"/submitCount",
			(viewState.getProperty("/submitCount") as number) + 1,
		);
		// `rawValue`, never `value`: a parser rewrites `value` and would hide the FNC1 bytes.
		this._decode(event.getParameter("rawValue") ?? "", event.getParameter("value") ?? "");
	}

	public onParserChange(event: Select$ChangeEvent): void {
		const key = event.getParameter("selectedItem")?.getKey();
		(this.byId("gs1Scanner") as ScannerInput).setParser(
			key === "stripLeadingZeros" ? stripLeadingZeros : null,
		);
	}

	public onOpenScanner(): void {
		this.getRouter().navTo("scanner");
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

	public onPresetPalletNoFnc1(): void {
		// Same data as the compliant pallet, separator omitted (scanner with FNC1 emission off):
		// the parser folds the next AI into the batch value.
		this._runPreset(
			`00106141411234567897` + `0109521234543213` + `11260101` + `10LOT42` + `17270101`,
		);
		// Decoding still succeeds, so say what was lost instead of leaving it to the tooltip.
		const model = this.getView()!.getModel("result") as TypedJSONModel<ResultState>;
		model.setProperty("/fnc1Missing", true);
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
		// Mirrors a real scan: the bytes land on the <input> unsanitised (FNC1
		// survives), then the parser runs on the same value.
		const scanner = this.byId("gs1Scanner") as ScannerInput;
		scanner.setValue(rawValue);
		// Presets bypass Enter, so apply the parser here to show value vs rawValue.
		this._decode(
			rawValue,
			(scanner.getParser() as ScannerInputParser | null)?.(rawValue) ?? rawValue,
		);
	}

	// #region doc:scanner-gs1-decode
	private _decode(rawValue: string, value = rawValue): void {
		const model = this.getView()!.getModel("result") as TypedJSONModel<ResultState>;
		if (rawValue === "") {
			model.setData({ ...EMPTY_RESULT });
			return;
		}
		const state: ResultState = {
			...EMPTY_RESULT,
			value,
			rawValue,
			rawValueDisplay: rawValue.replaceAll(FNC1, "<GS>"),
			valueDisplay: value.replaceAll(FNC1, "<GS>"),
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
			state.valueState = "Error";
			state.valueStateText = state.errorMessage;
		}
		model.setData(state);
	}
	// #endregion doc:scanner-gs1-decode
}
