import Dialog from "sap/m/Dialog";
import Device from "sap/ui/Device";
import type BaseObject from "sap/ui/base/Object";
import type Context from "sap/ui/model/Context";
import type JSONModel from "sap/ui/model/json/JSONModel";
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

/**
 * Controller for the DispatchedMessagesDialog fragment. The dispatcher on
 * the `v2dispatch` model feeds intercepted messages into a JSONModel and
 * hands the model to `DialogManager.open()` via `data`; `onData` binds it
 * to the dialog under the `dispatched` alias the fragment expects.
 *
 * @namespace demo.util.app.controller.dialogs
 */
// #region doc:dialog-abstract-controller
export default class DispatchedMessagesDialogController extends AbstractDialogController {
	public onData(data: object | Context | BaseObject | null): void {
		const dialog = this.getRootControl(Dialog);
		if (!dialog) return;
		dialog.setModel(data as JSONModel, "dispatched");
		dialog.setStretch(Device.system.phone);
	}

	public onClose(): void {
		this.getRootControl(Dialog)?.close();
	}
}
// #endregion doc:dialog-abstract-controller
