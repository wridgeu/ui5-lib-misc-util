import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class MessageBoxSequencer extends BaseController {
	// MessageBox runs onClose before the sequencer's afterClose listener
	// dequeues the next message, so the depth is re-read on the next tick.
	private _refreshDepthOnClose = { onClose: () => setTimeout(() => this.refreshQueueDepth()) };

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
			const message = template.replaceAll("#index", String(i));
			seq.handleMessage(message, this._refreshDepthOnClose);
		}

		this.refreshQueueDepth();
		this.logEvent(`Queued ${count} messages using template "${template}"`);
	}

	public onQueueSingle(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const template = model.getProperty("/messageTemplate") as string;
		const message = template.replaceAll("#index", "1");
		const seq = this.getOwnerComponent().getMessageBoxSequencer();

		seq.handleMessage(message, this._refreshDepthOnClose);
		this.refreshQueueDepth();
		this.logEvent(`Queued single message: "${message}"`);
	}

	public onQueue(): void {
		const seq = this.getOwnerComponent().getMessageBoxSequencer();
		seq.handleMessage("First message in the queue.", this._refreshDepthOnClose);
		seq.handleMessage(
			"Second message - shown after the first is closed.",
			this._refreshDepthOnClose,
		);
		seq.handleMessage("Third and final message.", this._refreshDepthOnClose);
		this.refreshQueueDepth();
		this.logEvent("Queued 3 hardcoded messages");
	}
}
