import type BaseObject from "sap/ui/base/Object";
import type Dialog from "sap/m/Dialog";
import type Context from "sap/ui/model/Context";
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

/**
 * @namespace demo.util.app.controller.dialogs
 */
export default class StackedDialogInnerController extends AbstractDialogController {
	public onData(_data: object | Context | BaseObject | null): void {
		// No data handling needed
	}

	public onClose(): void {
		const dialog = this.fragmentById<Dialog>("stackedInner");
		dialog?.close();
	}
}
