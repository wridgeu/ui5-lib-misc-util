import type ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import { compose, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

interface SubmitLogEntry {
	timestamp: string;
	controlId: string;
	rawValue: string;
	value: string;
}

/**
 * Controller for the Scanner demo page. Wires six `ScannerInput`
 * instances: pass-through, a digits-only parser, the `clearOnSubmit`
 * toggle, the `enableBrowserAutoComplete` toggle, a composed
 * digits-then-strip-leading-zeros parser built from the shipped parser
 * utilities, and a `TrimmedInput` subclass override. Every submit lands
 * in a JSON-model-backed log table so the raw vs. post-parse values are
 * visible side by side.
 *
 * @namespace demo.util.app.controller
 */
export default class Scanner extends BaseController {
	public onInit(): void {
		const model = new JSONModel({ entries: [] as SubmitLogEntry[] });
		this.getView()!.setModel(model, "scannerLog");
	}

	public onParseDigits(rawValue: string): string {
		return rawValue.replace(/\D/g, "");
	}

	/**
	 * Composed parser that strips non-digit characters, then strips
	 * leading zeros. Demonstrates composing library helpers with an
	 * inline consumer-defined step.
	 */
	public onParseDigitsThenStrip = compose(
		(raw: string) => raw.replace(/\D/g, ""),
		stripLeadingZeros,
	);

	public onSubmit(event: ScannerInput$SubmitEvent): void {
		const source = event.getSource() as ScannerInput;
		const entry: SubmitLogEntry = {
			timestamp: new Date().toLocaleTimeString(),
			controlId: source.getId().split("--").pop() ?? source.getId(),
			rawValue: event.getParameter("rawValue") ?? "",
			value: event.getParameter("value") ?? "",
		};
		const model = this.getView()!.getModel("scannerLog") as JSONModel;
		const current = (model.getProperty("/entries") as SubmitLogEntry[]) ?? [];
		// Project convention: arrays must go through setProperty rather than
		// setData merge (setData(..., true) cannot shrink arrays).
		model.setProperty("/entries", [entry, ...current]);
	}

	public onClearLog(): void {
		const model = this.getView()!.getModel("scannerLog") as JSONModel;
		model.setProperty("/entries", []);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
