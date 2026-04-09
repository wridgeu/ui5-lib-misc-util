import type BaseObject from "sap/ui/base/Object";
import type Control from "sap/ui/core/Control";
import type Context from "sap/ui/model/Context";
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

/**
 * @namespace demo.util.app.controller.dialogs
 */
export default class SampleDialogController extends AbstractDialogController {
	public onData(_data: object | Context | BaseObject | null): void {
		// Receive data from the caller
	}

	public onSave(): void {
		const dialog = this.fragmentById<Control>("sampleDialog");
		if (dialog) this.fireSaveEvent(dialog, null, {});
	}

	public onCancel(): void {
		const dialog = this.fragmentById<Control>("sampleDialog");
		if (dialog) this.fireCancelEvent(dialog);
	}
}
