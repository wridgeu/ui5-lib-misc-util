import type { Button$PressEvent } from "sap/m/Button";
import type InputBase from "sap/m/InputBase";
import MessageToast from "sap/m/MessageToast";
import type ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import { scanner } from "../model/formatter";
import BaseController from "./BaseController";

interface SubmitLogEntry {
	timestamp: string;
	controlId: string;
	rawValue: string;
	value: string;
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
	private readonly logModel = new TypedJSONModel<{ entries: SubmitLogEntry[] }>({ entries: [] });

	public onInit(): void {
		this.getView()!.setModel(this.logModel, "scannerLog");
	}

	/** Fills the input named by the button's `target` custom data with its `sample`, then focuses it. */
	public onTry(event: Button$PressEvent): void {
		const button = event.getSource();
		const input = this.byId(button.data("target") as string) as InputBase;
		input.setValue(button.data("sample") as string);
		input.focus();
	}

	public onExit(): void {
		this.logModel.destroy();
	}

	public onOpenGs1(): void {
		this.getRouter().navTo("scannerGs1");
	}

	// #region doc:scanner-submit
	public onSubmit(event: ScannerInput$SubmitEvent): void {
		const source = event.getSource() as ScannerInput;
		const entry: SubmitLogEntry = {
			timestamp: new Date().toLocaleTimeString(),
			controlId: this.getView()?.getLocalId(source.getId()) ?? source.getId(),
			rawValue: event.getParameter("rawValue") ?? "",
			value: event.getParameter("value") ?? "",
		};
		const current = this.logModel.getProperty("/entries");
		// Arrays go through setProperty: setData(..., true) cannot shrink them.
		this.logModel.setProperty("/entries", [entry, ...current]);
		// On a phone the log sits below every panel; the toast shows the result in place.
		MessageToast.show(
			`${scanner.visibleWhitespace(entry.rawValue)} -> ${scanner.visibleWhitespace(entry.value)}`,
		);
	}
	// #endregion doc:scanner-submit

	public onClearLog(): void {
		this.logModel.setProperty("/entries", []);
	}
}
