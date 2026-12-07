import type { Button$PressEvent } from "sap/m/Button";
import type InputBase from "sap/m/InputBase";
import MessageToast from "sap/m/MessageToast";
import type ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import { alphaInput, pipe, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

interface SubmitLogEntry {
	timestamp: string;
	controlId: string;
	rawValue: string;
	value: string;
}

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

/**
 * Quotes a log value so whitespace-only differences between the raw and
 * parsed value are visible; an empty string reads "(empty)".
 */
export function visibleWhitespace(value: string | null | undefined): string {
	return value ? JSON.stringify(value) : "(empty)";
}

/**
 * Controller for the Scanner demo page. Wires `ScannerInput`
 * instances: pass-through, a digits-only parser, the `clearOnSubmit`
 * toggle, the `autocomplete` toggle, a piped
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

	// #region doc:scanner-parse-digits
	public onParseDigits(rawValue: string): string {
		return digitsOnly(rawValue);
	}
	// #endregion doc:scanner-parse-digits

	/** Pads the extracted digits to eight characters using SAP ALPHA conversion. */
	public onParsePadded = pipe(digitsOnly, (digits: string) => alphaInput(digits, 8));

	/** Throws for inputs starting with "FAIL"; ScannerInput then falls back to the raw value. */
	public onParseFailing(rawValue: string): string {
		if (rawValue.startsWith("FAIL")) {
			throw new Error("Demo parser rejected the scan");
		}
		return rawValue.toUpperCase();
	}

	public formatVisible = visibleWhitespace;

	/** Fills the input named by the button's `target` custom data with its `sample`, then focuses it. */
	public onTry(event: Button$PressEvent): void {
		const button = event.getSource();
		const input = this.byId(button.data("target") as string) as InputBase;
		input.setValue(button.data("sample") as string);
		input.focus();
	}

	public onOpenGs1(): void {
		this.getRouter().navTo("scannerGs1");
	}

	/**
	 * Piped parser that strips non-digit characters, then strips
	 * leading zeros. Demonstrates piping library helpers with an
	 * inline consumer-defined step.
	 */
	// #region doc:scanner-compose
	public onParseDigitsThenStrip = pipe(digitsOnly, stripLeadingZeros);
	// #endregion doc:scanner-compose

	// #region doc:scanner-submit
	public onSubmit(event: ScannerInput$SubmitEvent): void {
		const source = event.getSource() as ScannerInput;
		const entry: SubmitLogEntry = {
			timestamp: new Date().toLocaleTimeString(),
			controlId: this.getView()?.getLocalId(source.getId()) ?? source.getId(),
			rawValue: event.getParameter("rawValue") ?? "",
			value: event.getParameter("value") ?? "",
		};
		const model = this.getView()!.getModel("scannerLog") as JSONModel;
		const current = (model.getProperty("/entries") as SubmitLogEntry[]) ?? [];
		// Arrays go through setProperty: setData(..., true) cannot shrink them.
		model.setProperty("/entries", [entry, ...current]);
		// On a phone the log sits below every panel; the toast shows the result in place.
		MessageToast.show(
			`${visibleWhitespace(entry.rawValue)} -> ${visibleWhitespace(entry.value)}`,
		);
	}
	// #endregion doc:scanner-submit

	public onClearLog(): void {
		const model = this.getView()!.getModel("scannerLog") as JSONModel;
		model.setProperty("/entries", []);
	}
}
