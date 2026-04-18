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

/**
 * Controller for the Tote demo page. The view ships two variants on one
 * page: a generic playground (this file) and an EWM-flavoured variant
 * added in Task 11.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisTote extends BaseController {
	public onInit(): void {
		const playgroundModel = new JSONModel({
			huident: "HU-001",
			title: "",
			columns: 2,
			rows: 2,
			startCorner: "TopLeft",
			selectedKey: "",
			eventLog: "",
		});
		this.getView()!.setModel(playgroundModel, "playground");

		const toteModel = new JSONModel({
			segments: [
				{
					key: "A",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "A",
					subtitle: "",
					state: "success",
				},
				{
					key: "B",
					logPos: 12,
					columnSpan: 1,
					rowSpan: 1,
					title: "B",
					subtitle: "",
					state: "",
				},
				{
					key: "C",
					logPos: 21,
					columnSpan: 1,
					rowSpan: 1,
					title: "C",
					subtitle: "",
					state: "warning",
				},
				{
					key: "D",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "D",
					subtitle: "",
					state: "",
				},
			],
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
			{
				keys: "<span><kbd>Page Up</kbd> / <kbd>Page Down</kbd></span>",
				description: "Jump by row",
			},
		]);
		this.getView()!.setModel(shortcutsModel, "shortcuts");
	}

	private generateSegments(columns: number, rows: number): ToteSegmentData[] {
		const segments: ToteSegmentData[] = [];
		for (let r = 1; r <= rows; r++) {
			for (let c = 1; c <= columns; c++) {
				segments.push({
					key: `${r}-${c}`,
					logPos: r * 10 + c,
					columnSpan: 1,
					rowSpan: 1,
					title: `${r}-${c}`,
					subtitle: "",
					state: "",
				});
			}
		}
		return segments;
	}

	public onGenerateGrid(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const columns = playgroundModel.getProperty("/columns") as number;
		const rows = playgroundModel.getProperty("/rows") as number;

		const toteModel = this.getView()!.getModel("tote") as JSONModel;
		toteModel.setProperty("/segments", this.generateSegments(columns, rows));

		this.logEvent(`Generated ${columns}x${rows} grid (${columns * rows} segments)`);
	}

	public onSegmentPress(event: Tote$SegmentPressEvent): void {
		const key = event.getParameter("key");
		const segment = event.getParameter("segment");
		const selectionChanged = event.getParameter("selectionChanged");
		const previousSelectedKey = event.getParameter("previousSelectedKey");
		this.logEvent(
			`Segment pressed: ${key} (${segment?.getTitle()}) selectionChanged=${selectionChanged} previousSelectedKey=${previousSelectedKey ?? ""}`,
		);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
