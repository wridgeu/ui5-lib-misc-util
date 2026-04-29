import MessageToast from "sap/m/MessageToast";
import type { Select$ChangeEvent } from "sap/m/Select";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { Tote$SegmentPressEvent } from "ui5/misc/util/gridvis/tote/Tote";
import BaseController from "./BaseController";

interface ToteSegmentData {
	key: string;
	logPos: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
	subtitle: string;
	state: string;
}

interface ToteScenario {
	name: string;
	columns: number;
	rows: number;
	segments: ToteSegmentData[];
}

/**
 * Controller for the Tote demo page. The view ships two variants on one
 * page: a generic playground and an EWM-flavoured variant demonstrating
 * the content aggregation slot.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisTote extends BaseController {
	private static readonly DEFAULT_SEGMENTS: ToteSegmentData[] = [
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

	private static readonly SCENARIOS: ToteScenario[] = [
		{
			name: "Default 2x2 with states",
			columns: 2,
			rows: 2,
			segments: GridvisTote.DEFAULT_SEGMENTS,
		},
		{
			name: "3x3 plain",
			columns: 3,
			rows: 3,
			segments: (() => {
				const rowLabels = ["A", "B", "C"];
				const segs: ToteSegmentData[] = [];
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
			segments: [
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
			segments: [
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
			segments: [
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
			columns: 2,
			rows: 2,
			startCorner: "TopLeft",
			cornerShape: "Rounded",
			// Shared Tote dimensions applied to both the generic and the EWM
			// variant, so visitors can see how sizing affects content wrapping
			// and the concentric-corner effect across both demos.
			width: "30rem",
			height: "20rem",
			selectedKey: "",
			eventLog: "",
		});
		this.getView()!.setModel(playgroundModel, "playground");

		const toteModel = new JSONModel({
			segments: GridvisTote.DEFAULT_SEGMENTS,
		});
		this.getView()!.setModel(toteModel, "tote");

		const shortcutsModel = new JSONModel([
			{
				keys: "<span><kbd>Arrow</kbd> keys</span>",
				description: "Navigate between segments",
			},
			{
				keys: "<span><kbd>Enter</kbd> / <kbd>Space</kbd></span>",
				description: "Press focused segment",
			},
			{
				keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
				description: "Jump to first / last segment",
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
		if (isNaN(idx) || idx < 0 || idx >= GridvisTote.SCENARIOS.length) return;

		const scenario = GridvisTote.SCENARIOS[idx];
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/columns", scenario.columns);
		playgroundModel.setProperty("/rows", scenario.rows);
		playgroundModel.setProperty("/selectedKey", "");

		const toteModel = this.getView()!.getModel("tote") as JSONModel;
		toteModel.setProperty("/segments", scenario.segments);

		this.logEvent(`Scenario changed to: ${scenario.name}`);
	}

	public onResetToDefaults(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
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

		const toteModel = this.getView()!.getModel("tote") as JSONModel;
		toteModel.setProperty("/segments", GridvisTote.DEFAULT_SEGMENTS);

		this.logEvent("Playground reset to defaults");
	}

	public onCornerShapeChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this.logEvent(`Corner shape changed to: ${selectedItem.getKey()}`);
	}

	public onSegmentPress(event: Tote$SegmentPressEvent): void {
		const key = event.getParameter("key");
		const segment = event.getParameter("segment");
		const selectionChanged = event.getParameter("selectionChanged");
		const previousSelectedKey = event.getParameter("previousSelectedKey");
		const label = segment?.getTitle() || key;
		const isToggleOff = key === previousSelectedKey;
		MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
		this.logEvent(
			`Segment pressed: ${key} (${segment?.getTitle()}) selectionChanged=${selectionChanged} previousSelectedKey=${previousSelectedKey ?? ""}`,
		);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	private readonly _ewmSegments = [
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
			segments: this._ewmSegments,
		});
		this.getView()!.setModel(ewm, "ewm");
	}

	public onSimulatePickTarget(): void {
		const ewm = this.getView()!.getModel("ewm") as JSONModel;
		const keys = this._ewmSegments.map((s) => s.huident);
		const current = ewm.getProperty("/selectedKey") as string;
		const next = keys[(keys.indexOf(current) + 1) % keys.length];
		ewm.setProperty("/selectedKey", next);
		this.logEvent(`EWM pick target simulated: ${next}`);
	}
}
