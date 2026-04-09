import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	Tablar$PressEvent,
	Tablar$DropRequestedEvent,
	Tablar$DropEvent,
} from "ui5/misc/util/gridvis/tablar/types";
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
			dragDropAutoUpdate: true,
			cornerStyle: "rounded",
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

	public onCellPress(event: Tablar$PressEvent): void {
		const col = event.getParameter("column");
		const row = event.getParameter("row");
		const item = event.getParameter("item");
		const detail = item ? item.getTitle() : "empty";
		this.logEvent(`Press: cell (${col}, ${row}) - ${detail}`);
	}

	public onDropRequested(event: Tablar$DropRequestedEvent): void {
		const action = event.getParameter("action");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(`DropRequested: action=${action} at (${col}, ${row})`);
		// Example: deny drops on column 1
		// if (col === 1) { event.preventDefault(); }
	}

	public onCellDrop(event: Tablar$DropEvent): void {
		const result = event.getParameter("result");
		const srcCol = event.getParameter("sourceColumn");
		const srcRow = event.getParameter("sourceRow");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(
			`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result?.success ? "OK" : "FAIL"}: ${result?.reason}`,
		);
	}

	public onCornerStyleChange(event: Tablar$PressEvent): void {
		const selectedItem = (event as any).getParameter("selectedItem") as { getKey(): string };
		const key = selectedItem.getKey();
		const tablar = this.byId("demoTablar") as Control;
		const domRef = tablar?.getDomRef() as HTMLElement | undefined;
		if (!domRef) return;

		if (key === "sharp") {
			domRef.style.setProperty("--ui5MiscUtilTablar-borderRadius", "0");
			domRef.style.setProperty("--ui5MiscUtilTablarCell-borderRadius", "0");
		} else {
			domRef.style.removeProperty("--ui5MiscUtilTablar-borderRadius");
			domRef.style.removeProperty("--ui5MiscUtilTablarCell-borderRadius");
		}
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
		playgroundModel.setProperty("/dragDropAutoUpdate", true);
		playgroundModel.setProperty("/cornerStyle", "rounded");

		const tablar = this.byId("demoTablar") as Control;
		const domRef = tablar?.getDomRef() as HTMLElement | undefined;
		if (domRef) {
			domRef.style.removeProperty("--ui5MiscUtilTablar-borderRadius");
			domRef.style.removeProperty("--ui5MiscUtilTablarCell-borderRadius");
		}

		this.logEvent("Layout reset to defaults");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
