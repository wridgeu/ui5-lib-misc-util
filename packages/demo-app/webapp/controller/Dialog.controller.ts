import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { CacheMode } from "ui5/misc/util/dialog/DialogProvider";
import BaseController from "./BaseController";

const DIALOGS = {
	SAMPLE: {
		fragmentName: "SampleDialog",
		controllerName: "SampleDialogController",
		closeEvents: ["CANCEL", "SAVE"],
	},
	STACKED_OUTER: {
		fragmentName: "StackedDialogOuter",
		controllerName: "StackedDialogOuterController",
	},
	STACKED_INNER: {
		fragmentName: "StackedDialogInner",
		controllerName: "StackedDialogInnerController",
	},
};

/**
 * @namespace demo.util.app.controller
 */
export default class Dialog extends BaseController {
	public onInit(): void {
		const model = new JSONModel({
			dataToPass: "Hello from playground",
			cacheMode: "destroy",
			lastEvent: "",
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
	}

	public onOpenDialog(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const dataToPass = model.getProperty("/dataToPass") as string;
		const cacheMode = model.getProperty("/cacheMode") as CacheMode;
		const id = `sampleDlg-${cacheMode}`;

		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id,
				owner: this.getView() as View,
				data: { message: dataToPass },
				...DIALOGS.SAMPLE,
				cacheMode,
			})
			.on("SAVE", () => {
				model.setProperty("/lastEvent", `SAVE (${cacheMode})`);
				this.logEvent(`SAVE event received (${cacheMode} mode)`);
			})
			.on("CANCEL", () => {
				model.setProperty("/lastEvent", `CANCEL (${cacheMode})`);
				this.logEvent(`CANCEL event received (${cacheMode} mode)`);
			});
	}

	public onOpenStackedDialogs(): void {
		this.logEvent("Opening outer dialog...");

		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "stackedOuter",
				owner: this.getView() as View,
				...DIALOGS.STACKED_OUTER,
			})
			.onPersistent("OPEN_INNER", () => {
				this.logEvent("Outer dialog → opening inner dialog...");
				this.getOwnerComponent()
					.getDialogManager()
					.open({
						id: "stackedInner",
						owner: this.getView() as View,
						...DIALOGS.STACKED_INNER,
					});
				this.logEvent("Inner dialog opened (press Escape to close top-down)");
			});
	}
}
