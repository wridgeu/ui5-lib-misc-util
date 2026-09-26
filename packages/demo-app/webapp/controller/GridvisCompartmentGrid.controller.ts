import MessageToast from "sap/m/MessageToast";
import type { Select$ChangeEvent } from "sap/m/Select";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { CompartmentGrid$ItemPressEvent } from "ui5/misc/util/gridvis/compartmentgrid/CompartmentGrid";
import BaseController from "./BaseController";

interface CompartmentGridItemData {
	key: string;
	logPos: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
	subtitle: string;
	state: string;
}

interface CompartmentGridScenario {
	name: string;
	columns: number;
	rows: number;
	items: CompartmentGridItemData[];
}

/**
 * Controller for the CompartmentGrid demo page. The view ships two variants on one
 * page: a generic playground and an EWM-flavoured variant demonstrating
 * the content aggregation slot.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisCompartmentGrid extends BaseController {
	private static readonly DEFAULT_ITEMS: CompartmentGridItemData[] = [
		{
			key: "A",
			logPos: 11,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin A",
			subtitle: "Picked",
			state: "success",
		},
		{
			key: "B",
			logPos: 12,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin B",
			subtitle: "Empty",
			state: "",
		},
		{
			key: "C",
			logPos: 21,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin C",
			subtitle: "Reserved",
			state: "warning",
		},
		{
			key: "D",
			logPos: 22,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin D",
			subtitle: "Empty",
			state: "",
		},
	];

	private static readonly SCENARIOS: CompartmentGridScenario[] = [
		{
			name: "Default 2x2 with states",
			columns: 2,
			rows: 2,
			items: GridvisCompartmentGrid.DEFAULT_ITEMS,
		},
		{
			name: "3x3 plain",
			columns: 3,
			rows: 3,
			items: (() => {
				const rowLabels = ["A", "B", "C"];
				const segs: CompartmentGridItemData[] = [];
				for (let r = 1; r <= 3; r++) {
					for (let c = 1; c <= 3; c++) {
						segs.push({
							key: `${r}-${c}`,
							logPos: r * 10 + c,
							columnSpan: 1,
							rowSpan: 1,
							title: `${rowLabels[r - 1]}${c}`,
							subtitle: "",
							state: "",
						});
					}
				}
				return segs;
			})(),
		},
		{
			name: "Spanning top row",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "top",
					logPos: 11,
					columnSpan: 2,
					rowSpan: 1,
					title: "Wide top",
					subtitle: "Spans 2 columns",
					state: "success",
				},
				{
					key: "bl",
					logPos: 21,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin A",
					subtitle: "Empty",
					state: "",
				},
				{
					key: "br",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin B",
					subtitle: "Reserved",
					state: "warning",
				},
			],
		},
		{
			name: "Mixed states",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "s1",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 1",
					subtitle: "Picked",
					state: "success",
				},
				{
					key: "s2",
					logPos: 12,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 2",
					subtitle: "Near expiry",
					state: "warning",
				},
				{
					key: "s3",
					logPos: 21,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 3",
					subtitle: "Damaged",
					state: "error",
				},
				{
					key: "s4",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 4",
					subtitle: "In transit",
					state: "information",
				},
			],
		},
		{
			name: "Sparse (placeholders visible)",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "sp1",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "HU-A",
					subtitle: "Occupied",
					state: "success",
				},
				{
					key: "sp2",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "HU-D",
					subtitle: "Warning",
					state: "warning",
				},
			],
		},
	];

	public onInit(): void {
		const playgroundModel = new JSONModel({
			title: "HU-001",
			subtitle: "",
			scenario: "0",
			columns: 2,
			rows: 2,
			startCorner: "TopLeft",
			cornerShape: "Rounded",
			// Shared CompartmentGrid dimensions applied to both the generic and the EWM
			// variant, so visitors can see how sizing affects content wrapping
			// and the concentric-corner effect across both demos.
			width: "30rem",
			height: "20rem",
			selectedKey: "",
			eventLog: "",
		});
		this.getView()!.setModel(playgroundModel, "playground");

		const compartmentGridModel = new JSONModel({
			items: GridvisCompartmentGrid.DEFAULT_ITEMS,
		});
		this.getView()!.setModel(compartmentGridModel, "compartmentgrid");

		const shortcutsModel = new JSONModel([
			{
				keys: "<span><kbd>Arrow</kbd> keys</span>",
				description: "Navigate between items",
			},
			{
				keys: "<span><kbd>Enter</kbd> / <kbd>Space</kbd></span>",
				description: "Press focused item",
			},
			{
				keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
				description: "Jump to first / last item",
			},
		]);
		this.getView()!.setModel(shortcutsModel, "shortcuts");

		this._setupEwmModel();
	}

	public onScenarioChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey();
		const idx = parseInt(key, 10);
		if (isNaN(idx) || idx < 0 || idx >= GridvisCompartmentGrid.SCENARIOS.length) return;

		const scenario = GridvisCompartmentGrid.SCENARIOS[idx];
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/columns", scenario.columns);
		playgroundModel.setProperty("/rows", scenario.rows);
		playgroundModel.setProperty("/selectedKey", "");

		const compartmentGridModel = this.getView()!.getModel("compartmentgrid") as JSONModel;
		compartmentGridModel.setProperty("/items", scenario.items);

		this.logEvent(`Scenario changed to: ${scenario.name}`);
	}

	public onResetToDefaults(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/scenario", "0");
		playgroundModel.setProperty("/columns", 2);
		playgroundModel.setProperty("/rows", 2);
		playgroundModel.setProperty("/startCorner", "TopLeft");
		playgroundModel.setProperty("/cornerShape", "Rounded");
		playgroundModel.setProperty("/width", "30rem");
		playgroundModel.setProperty("/height", "20rem");
		playgroundModel.setProperty("/selectedKey", "");
		playgroundModel.setProperty("/title", "HU-001");
		playgroundModel.setProperty("/subtitle", "");
		playgroundModel.setProperty("/eventLog", "");

		const compartmentGridModel = this.getView()!.getModel("compartmentgrid") as JSONModel;
		compartmentGridModel.setProperty("/items", GridvisCompartmentGrid.DEFAULT_ITEMS);

		this.logEvent("Playground reset to defaults");
	}

	public onCornerShapeChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this.logEvent(`Corner shape changed to: ${selectedItem.getKey()}`);
	}

	public onItemPress(event: CompartmentGrid$ItemPressEvent): void {
		const key = event.getParameter("key");
		const item = event.getParameter("item");
		const selectionChanged = event.getParameter("selectionChanged");
		const previousSelectedKey = event.getParameter("previousSelectedKey");
		const label = item?.getTitle() || key;
		const isToggleOff = key === previousSelectedKey;
		MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
		this.logEvent(
			`Item pressed: ${key} (${item?.getTitle()}) selectionChanged=${selectionChanged} previousSelectedKey=${previousSelectedKey ?? ""}`,
		);
	}

	private readonly _ewmItems = [
		{
			huident: "HU-A1",
			logPos: 11,
			columnSpan: 2,
			rowSpan: 1,
			state: "",
			matnr: "MAT-100",
			description: "Component body",
			batch: "B-0042",
			quantity: 20,
			uom: "EA",
			sled: "2026-08-01",
		},
		{
			huident: "HU-B1",
			logPos: 21,
			columnSpan: 1,
			rowSpan: 1,
			state: "warning",
			matnr: "MAT-101",
			description: "Seal ring",
			batch: "B-0043",
			quantity: 100,
			uom: "EA",
			sled: "2026-06-15",
		},
		{
			huident: "HU-B2",
			logPos: 22,
			columnSpan: 1,
			rowSpan: 1,
			state: "",
			matnr: "MAT-102",
			description: "Bolt set",
			batch: "B-0043",
			quantity: 50,
			uom: "EA",
			sled: "2026-09-10",
		},
	];

	private _setupEwmModel(): void {
		const ewm = new JSONModel({
			huident: "HU-TOP-001",
			columns: 2,
			rows: 2,
			selectedKey: "",
			items: this._ewmItems,
		});
		this.getView()!.setModel(ewm, "ewm");
	}

	public onSimulatePickTarget(): void {
		const ewm = this.getView()!.getModel("ewm") as JSONModel;
		const keys = this._ewmItems.map((s) => s.huident);
		const current = ewm.getProperty("/selectedKey") as string;
		const next = keys[(keys.indexOf(current) + 1) % keys.length];
		ewm.setProperty("/selectedKey", next);
		this.logEvent(`EWM pick target simulated: ${next}`);
	}
}
