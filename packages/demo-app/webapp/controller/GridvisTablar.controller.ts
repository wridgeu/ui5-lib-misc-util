import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import type TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";
import type { TablarDragResult } from "ui5/misc/util/gridvis/tablar/types";
import BaseController from "./BaseController";

// UI5 custom control events use dynamic parameter names
type UI5Event = { getParameter(name: string): unknown; preventDefault(): void };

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

	public onCellPress(event: UI5Event): void {
		const col = event.getParameter("column") as number;
		const row = event.getParameter("row") as number;
		const item = event.getParameter("item") as TablarItem | null;
		const detail = item ? item.getTitle() : "empty";
		this.logEvent(`Press: cell (${col}, ${row}) - ${detail}`);
	}

	public onDropRequested(event: UI5Event): void {
		const action = event.getParameter("action") as string;
		const col = event.getParameter("targetColumn") as number;
		const row = event.getParameter("targetRow") as number;
		this.logEvent(`DropRequested: action=${action} at (${col}, ${row})`);
		// Example: deny drops on column 1
		// if (col === 1) { event.preventDefault(); }
	}

	public onCellDrop(event: UI5Event): void {
		const result = event.getParameter("result") as TablarDragResult;
		const srcCol = event.getParameter("sourceColumn") as number;
		const srcRow = event.getParameter("sourceRow") as number;
		const col = event.getParameter("targetColumn") as number;
		const row = event.getParameter("targetRow") as number;
		this.logEvent(
			`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result.success ? "OK" : "FAIL"}: ${result.reason}`,
		);
	}

	public onCornerStyleChange(event: UI5Event): void {
		const selectedItem = event.getParameter("selectedItem") as { getKey(): string };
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
