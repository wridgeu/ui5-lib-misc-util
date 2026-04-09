import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class GridvisTablar extends BaseController {
	public onInit(): void {
		const tablarModel = new JSONModel();
		tablarModel.loadData(sap.ui.require.toUrl("demo/util/app/model/tablarData.json"));
		this.getView()!.setModel(tablarModel, "tablar");

		const playgroundModel = new JSONModel({
			columns: 4,
			rows: 3,
			cellWidth: "auto",
			cellHeight: "5rem",
			gap: "0.25rem",
			rotation: 0,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			eventLog: "",
		});
		this.getView()!.setModel(playgroundModel, "playground");
	}

	private logEvent(entry: string): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}

	public onCellPress(event: any): void {
		const col = event.getParameter("column");
		const row = event.getParameter("row");
		const item = event.getParameter("item");
		const detail = item ? item.getTitle() : "empty";
		this.logEvent(`Press: cell (${col}, ${row}) - ${detail}`);
	}

	public onCellDrop(event: any): void {
		const result = event.getParameter("result");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(`Drop: at (${col}, ${row}) - ${result.reason}`);
	}

	public onResetLayout(): void {
		const tablarModel = this.getView()!.getModel("tablar") as JSONModel;
		tablarModel.loadData(sap.ui.require.toUrl("demo/util/app/model/tablarData.json"));

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/columns", 4);
		playgroundModel.setProperty("/rows", 3);
		playgroundModel.setProperty("/cellWidth", "auto");
		playgroundModel.setProperty("/cellHeight", "5rem");
		playgroundModel.setProperty("/gap", "0.25rem");
		playgroundModel.setProperty("/rotation", 0);
		playgroundModel.setProperty("/dragDropEnabled", true);
		playgroundModel.setProperty("/dropSwapEnabled", true);
		this.logEvent("Layout reset to defaults");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
