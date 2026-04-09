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
			lastEvent: "",
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
	}

	private logEvent(entry: string): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}

	public onOpenDialog(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const dataToPass = model.getProperty("/dataToPass") as string;

		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "sampleDlg",
				rootView: this.getView() as View,
				data: { message: dataToPass },
				configuration: DIALOGS.SAMPLE,
			})
			.on("SAVE", () => {
				model.setProperty("/lastEvent", "SAVE");
				this.logEvent("SAVE event received");
			})
			.on("CANCEL", () => {
				model.setProperty("/lastEvent", "CANCEL");
				this.logEvent("CANCEL event received");
			});
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
