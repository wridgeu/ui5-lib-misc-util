import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

const DIALOGS = {
	SAMPLE: {
		fragmentName: "SampleDialog",
		controllerName: "SampleDialogController",
		closeEvents: ["CANCEL", "SAVE"] as string[],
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
		const cacheMode = model.getProperty("/cacheMode") as "destroy" | "reuse";
		const id = `sampleDlg-${cacheMode}`;

		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id,
				rootView: this.getView() as View,
				data: { message: dataToPass },
				configuration: { ...DIALOGS.SAMPLE, cacheMode },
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

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
