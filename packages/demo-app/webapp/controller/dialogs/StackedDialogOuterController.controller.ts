import type BaseObject from "sap/ui/base/Object";
import type Control from "sap/ui/core/Control";
import type Dialog from "sap/m/Dialog";
import type Context from "sap/ui/model/Context";
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

/**
 * @namespace demo.util.app.controller.dialogs
 */
export default class StackedDialogOuterController extends AbstractDialogController {
	public onData(_data: object | Context | BaseObject | null): void {
		// No data handling needed
	}

	public onOpenInner(): void {
		const dialog = this.fragmentById<Control>("stackedOuter");
		if (dialog) {
			this.fireDialogEvent(dialog, { eventId: "OPEN_INNER" });
		}
	}

	public onClose(): void {
		const dialog = this.fragmentById<Dialog>("stackedOuter");
		dialog?.close();
	}
}
