import MessageToast from "sap/m/MessageToast";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { BinVis$SegmentPressEvent } from "ui5/misc/util/gridvis/binvis/BinVis";
import BaseController from "./BaseController";

interface BinVisSegmentData {
	key: string;
	title: string;
	subtitle: string;
	state: string;
}

/**
 * @namespace demo.util.app.controller
 */
export default class GridvisBinVis extends BaseController {
	public onInit(): void {
		const playgroundModel = new JSONModel({
			columns: 2,
			rows: 2,
			startCorner: "TopLeft",
			fillOrder: "Spiral",
			showCustomContent: false,
			eventLog: "",
		});
		this.getView()!.setModel(playgroundModel, "playground");

		const binvisModel = new JSONModel({
			segments: this.generateSegments(2, 2),
		});
		this.getView()!.setModel(binvisModel, "binvis");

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

	private generateSegments(columns: number, rows: number): BinVisSegmentData[] {
		const total = columns * rows;
		const states = ["active", "", "inactive"];
		const segments: BinVisSegmentData[] = [];

		for (let i = 1; i <= total; i++) {
			segments.push({
				key: `seg${i}`,
				title: `Segment ${i}`,
				subtitle: `Position ${i} of ${total}`,
				state: states[i % states.length],
			});
		}
		return segments;
	}

	public onGenerateGrid(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const columns = playgroundModel.getProperty("/columns") as number;
		const rows = playgroundModel.getProperty("/rows") as number;

		const binvisModel = this.getView()!.getModel("binvis") as JSONModel;
		binvisModel.setProperty("/segments", this.generateSegments(columns, rows));

		this.logEvent(`Generated ${columns}x${rows} grid (${columns * rows} segments)`);
	}

	public onSegmentAction(segmentKey: string): void {
		MessageToast.show(`Action triggered from segment ${segmentKey}`);
		this.logEvent(`Segment action: ${segmentKey}`);
	}

	public onSegmentPress(event: BinVis$SegmentPressEvent): void {
		const key = event.getParameter("key");
		const segment = event.getParameter("segment");
		this.logEvent(`Segment pressed: ${key} (${segment?.getTitle()})`);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
