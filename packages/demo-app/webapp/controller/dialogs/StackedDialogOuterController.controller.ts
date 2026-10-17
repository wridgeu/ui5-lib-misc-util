import type BaseObject from "sap/ui/base/Object";
import Dialog from "sap/m/Dialog";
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
		const dialog = this.getRootControl(Dialog);
		if (dialog) {
			this.fireDialogEvent(dialog, { eventId: "OPEN_INNER" });
		}
	}

	public onCloseLatest(): void {
		const dialog = this.getRootControl(Dialog);
		if (dialog) {
			this.fireDialogEvent(dialog, { eventId: "CLOSE_LATEST" });
		}
	}

	public onClose(): void {
		this.getRootControl(Dialog)?.close();
	}
}
