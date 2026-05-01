import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class MessageBoxSequencer extends BaseController {
	public onInit(): void {
		const model = new JSONModel({
			messageCount: 3,
			messageTemplate: "Message #index",
			queueDepth: 0,
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
	}

	private refreshQueueDepth(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		const model = this.getView()!.getModel("playground") as JSONModel;
		model.setProperty("/queueDepth", seq.getQueueDepth());
	}

	public onQueueBatch(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const count = model.getProperty("/messageCount") as number;
		const template = model.getProperty("/messageTemplate") as string;
		const seq = this.getOwnerComponent().getMessageBoxSequencer();

		for (let i = 1; i <= count; i++) {
			const message = template.replace("#index", String(i));
			seq.handleMessage(message);
		}

		this.refreshQueueDepth();
		this.logEvent(`Queued ${count} messages using template "${template}"`);
	}

	public onQueueSingle(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const template = model.getProperty("/messageTemplate") as string;
		const message = template.replace("#index", "1");
		const seq = this.getOwnerComponent().getMessageBoxSequencer();

		seq.handleMessage(message);
		this.refreshQueueDepth();
		this.logEvent(`Queued single message: "${message}"`);
	}

	public onQueue(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		seq.handleMessage("First message in the queue.");
		seq.handleMessage("Second message - shown after the first is closed.");
		seq.handleMessage("Third and final message.");
		this.refreshQueueDepth();
		this.logEvent("Queued 3 hardcoded messages");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
