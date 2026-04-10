import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	Tablar$PressEvent,
	Tablar$DropRequestedEvent,
	Tablar$DropEvent,
	Tablar$RotateRequestedEvent,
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
			cellWidth: "1fr",
			cellHeight: "5rem",
			gap: "0.25rem",
			rotation: 0,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			dragDropAutoUpdate: true,
			showGrid: false,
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
		const dragged = event.getParameter("dragged");
		const srcCol = event.getParameter("sourceColumn");
		const srcRow = event.getParameter("sourceRow");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		const occupying = event.getParameter("occupyingItems");
		this.logEvent(
			`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result?.success ? "OK" : "FAIL"}: ${result?.reason}`,
		);

		// Update the JSON model to keep bindings in sync.
		// dragDropAutoUpdate sets properties on the elements directly, but
		// with one-way model binding the model must also be updated.
		if (result?.success && col != null && row != null) {
			const tablarModel = this.getView()!.getModel("tablar") as JSONModel;
			const items = tablarModel.getProperty("/items") as Record<string, unknown>[];
			const draggedKey = dragged?.getKey();

			if (result.reason?.includes("Swap") && occupying && srcCol != null && srcRow != null) {
				for (const occ of occupying) {
					const occIdx = items.findIndex((i) => i.key === occ.getKey());
					if (occIdx >= 0) {
						tablarModel.setProperty(`/items/${occIdx}/column`, srcCol);
						tablarModel.setProperty(`/items/${occIdx}/row`, srcRow);
					}
				}
			}

			const draggedIdx = items.findIndex((i) => i.key === draggedKey);
			if (draggedIdx >= 0) {
				tablarModel.setProperty(`/items/${draggedIdx}/column`, col);
				tablarModel.setProperty(`/items/${draggedIdx}/row`, row);
			}
		}
	}

	public onRotateRequested(event: Tablar$RotateRequestedEvent): void {
		const item = event.getParameter("item");
		const oldRot = event.getParameter("oldRotation");
		const newRot = event.getParameter("newRotation");
		this.logEvent(
			`RotateRequested: ${item?.getTitle() || item?.getKey()} ${oldRot}° → ${newRot}°`,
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

	public onLayoutPresetChange(event: Tablar$PressEvent): void {
		const selectedItem = (event as any).getParameter("selectedItem") as { getKey(): string };
		const key = selectedItem.getKey();
		const tablarModel = this.getView()!.getModel("tablar") as JSONModel;
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;

		const layouts: Record<string, { columns: number; rows: number; items: object[] }> = {
			default: {
				columns: 4,
				rows: 3,
				items: [
					{
						key: "item1",
						column: 1,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "Item 1",
						subtitle: "Large item",
						state: "occupied",
					},
					{
						key: "item2",
						column: 3,
						row: 1,
						columnSpan: 1,
						rowSpan: 2,
						title: "Item 2",
						subtitle: "Tall item",
						state: "occupied",
					},
					{
						key: "item3",
						column: 4,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "Item 3",
						subtitle: "",
						state: "active",
					},
					{
						key: "item4",
						column: 1,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Item 4",
						subtitle: "Small",
						state: "",
					},
					{
						key: "item5",
						column: 2,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Item 5",
						subtitle: "",
						state: "warning",
					},
					{
						key: "item6",
						column: 1,
						row: 3,
						columnSpan: 2,
						rowSpan: 1,
						title: "Item 6",
						subtitle: "Bottom row",
						state: "",
					},
					{
						key: "item7",
						column: 4,
						row: 2,
						columnSpan: 1,
						rowSpan: 2,
						title: "Item 7",
						subtitle: "Corner item",
						state: "blocked",
					},
				],
			},
			sparse: {
				columns: 5,
				rows: 4,
				items: [
					{
						key: "hu1",
						column: 1,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "HU-001",
						subtitle: "Rotatable",
						state: "occupied",
					},
					{
						key: "hu2",
						column: 4,
						row: 1,
						columnSpan: 1,
						rowSpan: 2,
						title: "HU-002",
						subtitle: "Tall",
						state: "active",
					},
					{
						key: "hu3",
						column: 2,
						row: 2,
						columnSpan: 2,
						rowSpan: 1,
						title: "HU-003",
						subtitle: "Rotatable",
						state: "",
					},
					{
						key: "hu4",
						column: 3,
						row: 3,
						columnSpan: 2,
						rowSpan: 1,
						title: "HU-004",
						subtitle: "Wide",
						state: "warning",
					},
				],
			},
			full: {
				columns: 3,
				rows: 3,
				items: [
					{
						key: "a",
						column: 1,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "A",
						subtitle: "",
						state: "occupied",
					},
					{
						key: "b",
						column: 2,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "B",
						subtitle: "",
						state: "active",
					},
					{
						key: "c",
						column: 3,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "C",
						subtitle: "",
						state: "",
					},
					{
						key: "d",
						column: 1,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "D",
						subtitle: "",
						state: "warning",
					},
					{
						key: "e",
						column: 2,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "E",
						subtitle: "",
						state: "",
					},
					{
						key: "f",
						column: 3,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "F",
						subtitle: "",
						state: "blocked",
					},
					{
						key: "g",
						column: 1,
						row: 3,
						columnSpan: 1,
						rowSpan: 1,
						title: "G",
						subtitle: "",
						state: "",
					},
					{
						key: "h",
						column: 2,
						row: 3,
						columnSpan: 1,
						rowSpan: 1,
						title: "H",
						subtitle: "",
						state: "occupied",
					},
					{
						key: "i",
						column: 3,
						row: 3,
						columnSpan: 1,
						rowSpan: 1,
						title: "I",
						subtitle: "",
						state: "active",
					},
				],
			},
			spanning: {
				columns: 6,
				rows: 4,
				items: [
					{
						key: "s1",
						column: 1,
						row: 1,
						columnSpan: 3,
						rowSpan: 2,
						title: "Large HU",
						subtitle: "3x2 item",
						state: "occupied",
					},
					{
						key: "s2",
						column: 5,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "Wide",
						subtitle: "2x1",
						state: "active",
					},
					{
						key: "s3",
						column: 1,
						row: 3,
						columnSpan: 1,
						rowSpan: 2,
						title: "Tall",
						subtitle: "1x2",
						state: "warning",
					},
					{
						key: "s4",
						column: 3,
						row: 3,
						columnSpan: 2,
						rowSpan: 1,
						title: "Medium",
						subtitle: "2x1",
						state: "",
					},
				],
			},
		};

		const layout = layouts[key];
		if (!layout) return;

		playgroundModel.setProperty("/columns", layout.columns);
		playgroundModel.setProperty("/rows", layout.rows);
		tablarModel.setProperty("/items", layout.items);
		this.logEvent(`Layout changed to: ${key}`);
	}

	public onResetLayout(): void {
		const tablarModel = this.getView()!.getModel("tablar") as JSONModel;
		tablarModel.loadData(sap.ui.require.toUrl("demo/util/app/model/tablarData.json"));

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/columns", 4);
		playgroundModel.setProperty("/rows", 3);
		playgroundModel.setProperty("/cellWidth", "1fr");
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
