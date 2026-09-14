import type BaseObject from "sap/ui/base/Object";
import type Dialog from "sap/m/Dialog";
import type Context from "sap/ui/model/Context";
import JSONModel from "sap/ui/model/json/JSONModel";
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

/**
 * @namespace demo.util.app.controller.dialogs
 */
export default class SampleDialogController extends AbstractDialogController {
	public onData(data: object | Context | BaseObject | null): void {
		this.getRootControl<Dialog>()?.setModel(new JSONModel(data ?? {}), "sample");
	}

	public onSave(): void {
		const dialog = this.getRootControl<Dialog>();
		if (dialog) this.fireDialogEvent(dialog, { eventId: "SAVE" });
		// Explicitly close the dialog for reuse-mode compatibility.
		// In destroy mode the DialogProvider already destroyed it above,
		// so getRootControl returns undefined and this is a no-op.
		this.getRootControl<Dialog>()?.close();
	}

	public onCancel(): void {
		const dialog = this.getRootControl<Dialog>();
		if (dialog) this.fireDialogEvent(dialog, { eventId: "CANCEL" });
		this.getRootControl<Dialog>()?.close();
	}
}
